"""Offline browser acceptance against the actual application and disposable SQLite data."""
import argparse
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright, expect, Error
except ImportError:
    print('BLOCKED: install Python Playwright and a supported Chromium browser')
    sys.exit(77)

ROOT = Path(__file__).resolve().parent.parent
NODE = os.environ.get('C_SUITE_NODE', 'node')
SEED = """import {WorkspaceStore} from './src/workspace-store.mjs';
import {randomUUID} from 'node:crypto';
const s=new WorkspaceStore(process.env.C_SUITE_DB_PATH);
try{const pairs=[];for(const width of [1280,390]){const a=s.create('Same fixture name','Fictional A '+width).organization,b=s.create('Same fixture name','Fictional B '+width).organization;
for(const [org,tag] of [[a,'A'],[b,'B']]){
 s.addKnowledge(org.id,1,'Fixture source',tag+' private fixture '+width);
 const base={schemaVersion:1,officerId:'daniel',revision:1,status:'draft',evidenceStatus:'hypothetical',sources:[]};
 const items=[{...base,artifactId:randomUUID(),type:'document',title:'Fixture document',body:tag+' document'},{...base,artifactId:randomUUID(),type:'decision',title:'Fixture decision',body:tag+' decision'},{...base,artifactId:randomUUID(),type:'chart',title:'Fixture chart',chartType:'bar',unit:'units',data:[{label:'Zero',value:0},{label:'Missing',value:null},{label:'Three',value:3}]}];
 const c=s.meetingContext(org.id,1,null,0);s.save(org.id,1,items,new Set(['daniel']),[],{context:c,message:'Fictional consultation',result:{results:[{id:'daniel',text:tag+' historical response'}],errors:[],receipts:[]}});
 if(tag==='A')a.meetingId=c.meetingId;
}pairs.push({width,a,b});}console.log(JSON.stringify(pairs));}finally{s.close()}
"""

def missing_browser_dependency(error):
    message = str(error)
    if "Executable doesn't exist" in message:
        return True
    # An installed launcher can exist while its absolute executable target is absent.
    missing = re.search(r'exec: (/[^\r\n]+?): not found', message)
    return bool(missing and not Path(missing.group(1)).exists())


def capture_directory(root):
    local = root / 'local'
    local.mkdir(exist_ok=True)
    if local.is_symlink() or not local.is_dir():
        raise RuntimeError('local/ must be a real directory')
    return Path(tempfile.mkdtemp(prefix='browser-', dir=local))


def main(capture=False):
    if not __debug__:
        raise RuntimeError("Browser qualification requires Python assertions enabled")
    evidence = capture_directory(ROOT) if capture else None
    if evidence is not None:
        print('Browser evidence directory: ' + str(evidence), flush=True)
    with tempfile.TemporaryDirectory(prefix='csuite-w1-browser-') as tmp:
        env = {k:v for k,v in os.environ.items() if k not in ('NODE_OPTIONS','NODE_PATH')}
        env.update(OPENROUTER_API_KEY='', OPENAI_API_KEY='', ANTHROPIC_API_KEY='', ALLOW_PAID_MODELS='0', C_SUITE_DB_PATH=str(Path(tmp)/'fixture.sqlite'))
        seed = subprocess.run([NODE,'--input-type=module','-e',SEED],cwd=ROOT,env=env,capture_output=True,text=True,check=True,timeout=15)
        pairs = json.loads(seed.stdout)
        assert [pair['width'] for pair in pairs] == [1280,390]
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0)); port=sock.getsockname()[1]
        origin=f'http://127.0.0.1:{port}'; env['PORT']=str(port)
        with open(Path(tmp)/'server.log','w+',encoding='utf-8') as log:
            child=subprocess.Popen([NODE,'src/server.mjs'],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT)
            try:
                for _ in range(100):
                    if child.poll() is not None: raise RuntimeError('Server exited during startup')
                    try:
                        with urllib.request.urlopen(origin+'/api/config',timeout=1) as response:
                            config=json.load(response); break
                    except OSError: time.sleep(.05)
                else: raise RuntimeError('Server did not become ready')
                with sync_playwright() as p:
                    options={'headless':True}
                    if os.environ.get('C_SUITE_CHROMIUM'): options['executable_path']=os.environ['C_SUITE_CHROMIUM']
                    try: browser=p.chromium.launch(**options)
                    except Error as exc:
                        if missing_browser_dependency(exc): print('BLOCKED: Chromium executable unavailable'); return 77
                        raise
                    try:
                        journeys=[]
                        for pair in pairs:
                            width=pair['width']; height=900 if width==1280 else 844; a,b=pair['a'],pair['b']
                            page=browser.new_page(viewport={'width':width,'height':height},accept_downloads=True)
                            page.set_default_timeout(5000)
                            errors=[]; external=[]
                            page.on('pageerror',lambda e:errors.append(str(e)))
                            dialogs=[]; deny_approval=True
                            def handle_dialog(dialog):
                                nonlocal deny_approval
                                message=dialog.message
                                if dialog.type!='confirm' or not message.startswith(('Clear the current conversation,','Clear the temporary commercial review?','Clear the temporary financial reconciliation?','Clear the temporary advisory brief?','Remove the selected source from this consultation?','Save a new principal-authored revision?','Approve this decision as principal?','Record this commitment as completed by principal report?')):
                                    errors.append('Unexpected dialog: '+dialog.type+' '+message); dialog.dismiss(); return
                                if message.startswith('Approve this decision as principal?') and deny_approval:
                                    deny_approval=False; dialogs.append('approval-dismissed'); dialog.dismiss(); return
                                dialogs.append('approval-accepted' if message.startswith('Approve this decision as principal?') else 'other-confirmed'); dialog.accept()
                            page.on('dialog',handle_dialog)
                            def route_request(route):
                                if route.request.url.startswith(origin+'/'): route.continue_()
                                else: external.append(route.request.url); route.abort()
                            page.route('**/*',route_request)
                            try: page.goto(origin,wait_until='load'); page.evaluate("document.querySelectorAll('details.optional-tools').forEach(d=>d.open=true)")
                            except Error as exc:
                                if 'ERR_BLOCKED_BY_ADMINISTRATOR' in str(exc): print('BLOCKED: browser administrator policy prevents local navigation'); return 77
                                raise
                            assert page.evaluate('({width:innerWidth,height:innerHeight})')=={'width':width,'height':height}
                            assert len(config['agents'])==9 and config['allowPaid'] is False and config['hasKey'] is False
                            expect(page.locator('#view-organization')).to_be_visible()
                            expect(page.locator('#send')).to_be_disabled()
                            page.locator('#nav-consult').focus(); page.keyboard.press('Tab'); expect(page.locator('#nav-briefing')).to_be_focused()
                            page.keyboard.press('Enter'); expect(page.locator('#view-briefing')).to_be_visible(); expect(page.locator('#briefingSummary')).to_contain_text('Select or create')
                            page.keyboard.press('Tab'); expect(page.locator('#nav-artifacts')).to_be_focused()
                            page.keyboard.press('Enter'); expect(page.locator('#view-artifacts')).to_be_visible()
                            def open_workspace(org):
                                page.locator('#nav-organization').click(); page.locator('#listWorkspaces').click(); page.locator('#savedWorkspaces').select_option(org['id']); page.locator('#openWorkspace').click(); expect(page.locator('#view-consult')).to_be_visible()
                                expect(page.locator('#context')).to_have_value(org['context'])
                            # In-content keyboard navigation must move focus out of the hidden view.
                            page.locator('#nav-consult').click()
                            page.locator('#consultSetup').focus()
                            page.keyboard.press('Enter')
                            expect(page.locator('#view-organization h1')).to_be_focused()
                            page.keyboard.press('Tab')
                            expect(page.locator('#org')).to_be_focused()
                            # Exercise the accepted maximum-length name through the real UI.
                            page.locator('#nav-organization').click()
                            page.locator('#org').fill('W'*100)
                            page.locator('#apply').click()
                            expect(page.locator('#roomName')).to_have_text('W'*100+' boardroom')
                            expect(page.locator('#roomName')).to_be_focused()
                            assert page.evaluate("""() => {
                                const title=document.querySelector('#roomName');
                                const heading=title.closest('.heading').getBoundingClientRect();
                                const button=document.querySelector('#reset').getBoundingClientRect();
                                return document.documentElement.scrollWidth<=innerWidth+2 &&
                                    title.scrollWidth<=title.getBoundingClientRect().width+1 &&
                                    button.right<=heading.right+1 &&
                                    document.querySelector('#workspaceIdentity').scrollWidth<=
                                        document.querySelector('#workspaceIdentity').clientWidth+1;
                            }"""),f'Long organization name overflows at {width}px'
                            expect(page.locator('#reset')).to_be_visible()
                            open_workspace(a); expect(page.locator('#send')).to_be_disabled()
                            # People planning uses the existing organization and consultation views.
                            # Preparing a work product must not submit an inference or workspace write.
                            people_requests=[]
                            page.on('request',lambda request: people_requests.append(request.url) if request.url.startswith(origin+'/api/') else None)
                            for kind, phrase in [('role','proposed role charter'),('interview','structured job-related interview guide'),('capacity','work and capability gaps'),('development','team-level development plan')]:
                                page.locator('#nav-organization').click()
                                page.locator('#peoplePlanType').select_option(kind)
                                expect(page.locator('#preparePeoplePlan')).to_be_enabled()
                                if evidence is not None and kind=='role':
                                    page.locator('#peopleHeading').scroll_into_view_if_needed()
                                    page.screenshot(path=str(evidence / f'{width}x{height}-people-organization.png'), animations='disabled')
                                page.locator('#preparePeoplePlan').focus()
                                page.keyboard.press('Enter')
                                expect(page.locator('#view-consult')).to_be_visible()
                                expect(page.locator('#chatTitle')).to_have_text('Morgan Ellis')
                                expect(page.locator('#prompt')).to_be_focused()
                                assert phrase in page.locator('#prompt').input_value()
                                expect(page.locator('#artifactMode')).to_be_checked()
                                expect(page.locator('#skillChoice')).to_have_value('learning-evidence-progression' if kind=='development' else '')
                                expect(page.locator('#includeKnowledge')).not_to_be_checked()
                                expect(page.locator('#providerConsent')).not_to_be_checked()
                                expect(page.locator('#send')).to_be_disabled()
                                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
                                if evidence is not None and kind=='role':
                                    page.screenshot(path=str(evidence / f'{width}x{height}-people-draft.png'), animations='disabled')
                                page.locator('#nav-organization').click()
                                expect(page.locator('#preparePeoplePlan')).to_be_disabled()
                                expect(page.locator('#peoplePlanStatus')).to_contain_text('new meeting')
                                page.locator('#nav-consult').click()
                                page.locator('#prompt').fill('')
                            page.locator('#nav-organization').click()
                            page.locator('#peoplePlanType').select_option('capacity')
                            page.get_by_text('Role-capacity worksheet (offline)',exact=True).click()
                            for role,demand,current,proposed in [('Support','30.25','20.1','31'),('Engineering','5','20','0'),('Marketing','','0','')]:
                                for field,value in [('Role',role),('Demand',demand),('Current',current),('Proposed',proposed),('Basis','Fictional role-level estimate')]:
                                    page.locator('#capacity'+field).fill(value)
                                page.locator('#capacityAdd').click()
                            expect(page.locator('#capacityStatus')).to_contain_text('10.15 h/week (2/3 roles known; partial)')
                            expect(page.locator('#capacityStatus')).to_contain_text('5.00 h/week (2/3 roles known; partial)')
                            expect(page.locator('#capacityResults')).to_contain_text('Unknown')
                            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
                            if evidence is not None:
                                page.locator('#capacityResults').scroll_into_view_if_needed()
                                page.screenshot(path=str(evidence / f'{width}x{height}-role-capacity.png'),animations='disabled')
                            page.locator('#capacityInclude').check()
                            page.locator('#preparePeoplePlan').click()
                            assert '"currentShortfall":1015' in page.locator('#prompt').input_value()
                            expect(page.locator('#send')).to_be_disabled()
                            page.locator('#prompt').fill('')
                            page.locator('#nav-organization').click()
                            page.locator('#capacityResults').get_by_role('button',name='Remove Support').click()
                            page.locator('#capacityResults').get_by_role('button',name='Remove Engineering').click()
                            page.locator('#capacityResults').get_by_role('button',name='Remove Marketing').click()
                            expect(page.locator('#capacityResults')).to_be_empty()
                            page.locator('#commercialOffer').fill('Fictional service launch')
                            page.locator('#commercial-marcus-status').select_option('supported')
                            expect(page.locator('#prepareCommercial')).to_be_disabled()
                            page.locator('#commercial-marcus-basis').fill('Fictional signed scope r1')
                            page.locator('#commercial-morgan-status').select_option('gap')
                            page.locator('#commercial-morgan-basis').fill('Fictional capacity record r2')
                            expect(page.locator('#commercialSummary')).to_contain_text('HOLD: reported gap')
                            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
                            if evidence is not None:
                                page.locator('#commercialHeading').scroll_into_view_if_needed()
                                page.screenshot(path=str(evidence / f'{width}x{height}-commercial-review.png'),animations='disabled')
                            page.locator('#prepareCommercial').focus()
                            page.keyboard.press('Enter')
                            expect(page.locator('#mode')).to_have_value('council')
                            expect(page.locator('#prompt')).to_be_focused()
                            assert set(page.locator('#inviteList input:checked').evaluate_all('(items)=>items.map(x=>x.value)'))=={'marcus','elena','priya','morgan'}
                            assert 'HOLD_GAP' in page.locator('#prompt').input_value()
                            expect(page.locator('#send')).to_be_disabled()
                            page.locator('#prompt').fill('')
                            page.locator('#nav-organization').click()
                            page.locator('#clearCommercial').click()
                            expect(page.locator('#commercialOffer')).to_have_value('')
                            page.get_by_text('Offline statement tie-out',exact=True).click()
                            page.locator('#financePeriod').fill('Fictional quarter')
                            page.locator('#financeUnit').fill('USD unscaled')
                            for key,value in [('assets','100.25'),('liabilities','80.10'),('equity','20.14'),('balanceCash','0')]:
                                page.locator('#finance-'+key).fill(value)
                            page.locator('#finance-balance-basis').fill('Fictional balance revision 1')
                            expect(page.locator('#financeSummary')).to_contain_text('HOLD: arithmetic mismatch')
                            expect(page.locator('#financeResults')).to_contain_text('Balance sheet identity: MISMATCH · reported minus calculated 0.01')
                            expect(page.locator('#financeResults')).to_contain_text('Cash movement identity: UNKNOWN')
                            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
                            if evidence is not None:
                                page.locator('#financeResults').scroll_into_view_if_needed()
                                page.screenshot(path=str(evidence / f'{width}x{height}-financial-reconciliation.png'),animations='disabled')
                            page.locator('#prepareFinance').focus()
                            page.keyboard.press('Enter')
                            expect(page.locator('#board button[data-id="daniel"]')).to_have_attribute('aria-pressed','true')
                            expect(page.locator('#prompt')).to_be_focused()
                            assert 'HOLD_MISMATCH' in page.locator('#prompt').input_value()
                            expect(page.locator('#send')).to_be_disabled()
                            page.locator('#prompt').fill('')
                            page.locator('#nav-organization').click()
                            page.locator('#clearFinance').click()
                            expect(page.locator('#financePeriod')).to_have_value('')
                            page.get_by_text('Prepare a cross-functional decision brief',exact=True).click()
                            page.locator('#reviewObjective').fill('Fictional improved first value')
                            page.locator('#reviewSource').select_option(index=1)
                            expect(page.locator('#reviewSummary')).to_contain_text('HOLD')
                            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
                            if evidence is not None:
                                page.locator('#reviewHeading').scroll_into_view_if_needed()
                                page.screenshot(path=str(evidence / f'{width}x{height}-strategic-review.png'),animations='disabled')
                            page.locator('#prepareReview').focus()
                            page.keyboard.press('Enter')
                            expect(page.locator('#prompt')).to_be_focused()
                            assert set(page.locator('#inviteList input:checked').evaluate_all('(items)=>items.map(x=>x.value)'))=={'nadia'}
                            expect(page.locator('#includeKnowledge')).to_be_checked()
                            expect(page.locator('#includeKnowledge')).to_be_disabled()
                            expect(page.locator('#pinnedKnowledgeNotice')).to_contain_text('only this document')
                            expect(page.locator('#send')).to_be_disabled()
                            page.locator('#clearPinnedKnowledge').click()
                            page.locator('#prompt').fill('')
                            page.locator('#nav-organization').click()
                            page.locator('#clearReview').click()
                            page.locator('#reviewKind').select_option('supplier')
                            page.locator('#reviewObjective').fill('Fictional supplier continuity')
                            page.locator('#prepareReview').click()
                            assert set(page.locator('#inviteList input:checked').evaluate_all('(items)=>items.map(x=>x.value)'))=={'adrian','samira','morgan'}
                            assert 'HOLD_INCOMPLETE' in page.locator('#prompt').input_value()
                            expect(page.locator('#includeKnowledge')).not_to_be_checked()
                            page.locator('#prompt').fill('')
                            page.locator('#nav-organization').click()
                            page.locator('#clearReview').click()
                            page.locator('#nav-consult').click()
                            assert not people_requests, f'Planning preparation triggered API requests: {people_requests}'
                            page.locator('#board button[data-id="alex"]').click()
                            page.locator('#artifactMode').uncheck()
                            for action,target in [('consultSettings','settings'),('consultArtifacts','artifacts')]:
                                page.locator('#nav-consult').click()
                                page.locator('#'+action).focus()
                                page.keyboard.press('Enter')
                                expect(page.locator('#view-'+target+' h1')).to_be_focused()
                            page.locator('#nav-consult').focus()
                            page.keyboard.press('Enter')
                            expect(page.locator('#nav-consult')).to_be_focused()
                            for view in ['consult','briefing','artifacts','knowledge','organization','settings']:
                                page.locator('#nav-'+view).click(); expect(page.locator('#view-'+view)).to_be_visible(); expect(page.locator('#nav-'+view)).to_have_attribute('aria-pressed','true')
                                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'),f'Horizontal overflow in {view} at {width}px'
                                if evidence is not None:
                                    if view == 'artifacts': expect(page.get_by_role('heading',name='Fixture document',exact=True)).to_be_visible()
                                    if view == 'knowledge': expect(page.locator('#knowledgeList')).to_contain_text('A private fixture')
                                    if view == 'briefing': expect(page.locator('#briefingReport')).to_contain_text('Decisions awaiting you (1)'); expect(page.locator('#briefingReport')).to_contain_text('Fixture decision'); expect(page.locator('#briefingReport')).to_contain_text('Fixture document')
                                    page.screenshot(path=str(evidence / f'{width}x{height}-{view}.png'), animations='disabled')
                            page.locator('#nav-knowledge').click()
                            page.locator('#knowledgeFile').set_input_files({'name':'Board memo.md','mimeType':'text/markdown','buffer':'Fictional board memo for upload qualification.'.encode()})
                            expect(page.locator('#knowledgeFileStatus')).to_contain_text('Added Board memo'); expect(page.locator('#knowledgeList')).to_contain_text('Fictional board memo')
                            page.locator('#knowledgeFile').set_input_files({'name':'too-long.txt','mimeType':'text/plain','buffer':('x'*6001).encode()})
                            expect(page.locator('#knowledgeFileStatus')).to_contain_text('limit is 6,000')
                            page.locator('#nav-briefing').click(); expect(page.locator('#briefingReport')).to_contain_text('Board memo')
                            page.locator('#nav-artifacts').click()
                            doc=page.locator('#artifactList > article').filter(has=page.get_by_role('heading',name='Fixture document',exact=True))
                            doc.locator('summary').filter(has_text='Edit or view versions').click(); doc.locator('textarea').fill('A revised document'); page.locator('#artifactSearch').fill('not present'); page.locator('#clearArtifactFilters').click(); expect(doc.locator('textarea')).to_have_value('A revised document')
                            doc.get_by_role('button',name='Save principal revision').click(); expect(doc.locator('pre').first).to_have_text('A revised document')
                            doc.locator('summary').filter(has_text='Edit or view versions').click()
                            doc.get_by_role('button', name='View version history').click()
                            expect(doc.locator('article pre')).to_have_text(['A document', 'A revised document'])
                            def schedule_follow(button, note):
                                page.locator(button).press('Enter')
                                dialog=page.get_by_role('dialog',name='Decision follow-ups')
                                expect(dialog).to_be_visible()
                                dialog.get_by_role('button',name=re.compile('Fixture decision')).click()
                                expect(page.locator('#followAction')).to_be_focused()
                                page.locator('#followDue').fill('2001-01-01')
                                page.locator('#followNote').fill(note)
                                page.locator('#saveFollow').click()
                                expect(page.locator('#followSummary')).to_contain_text('Overdue 1')
                                expect(page.locator('#followList')).to_contain_text(note)
                                if evidence is not None:
                                    page.screenshot(path=str(evidence / f'{width}x{height}-{button[1:]}.png'), animations='disabled')
                                assert dialog.evaluate('(d)=>d.scrollWidth<=d.clientWidth+1 && d.getBoundingClientRect().right<=innerWidth')
                                page.keyboard.press('Escape')
                                expect(page.locator(button)).to_be_focused()
                            schedule_follow('#registerFollow','Review draft')
                            decision=page.locator('#artifactList > article').filter(has=page.get_by_role('heading',name='Fixture decision',exact=True))
                            decision.locator('summary').filter(has_text='Edit or view versions').click(); decision.locator('textarea').fill('A revised decision'); decision.get_by_role('button',name='Approve decision').click(); expect(page.locator('#error')).to_contain_text('Save or discard')
                            decision.get_by_role('button',name='Save principal revision').click(); expect(decision.locator('pre').first).to_have_text('A revised decision'); decision.get_by_role('button',name='Approve decision').click(); expect(page.locator('#countApproved')).to_have_text('0')
                            assert dialogs.count('approval-dismissed')==1
                            expect(decision.get_by_role('button',name='Approve decision')).to_be_visible()
                            decision.get_by_role('button',name='Approve decision').click(); expect(page.locator('#countApproved')).to_have_text('1')
                            assert dialogs.count('approval-accepted')==1
                            decision.locator('summary').filter(has_text='Decision audit trail').click()
                            expect(decision.locator('ol li').filter(has_text='Principal approval · decision revision 3')).to_be_visible()
                            expect(decision.get_by_role('button', name='Approve decision')).to_have_count(0)
                            chart=page.locator('#artifactList > article').filter(has=page.get_by_role('heading',name='Fixture chart',exact=True)); expect(chart.get_by_role('table')).to_be_visible(); expect(chart.get_by_role('cell',name='0',exact=True)).to_be_visible(); expect(chart.get_by_role('cell',name='Missing',exact=True).last).to_be_visible()
                            page.locator('#nav-artifacts').click(); page.locator('#listMeetings').click(); page.locator('#meetingArchive').select_option(a['meetingId']); page.locator('#openMeetingArchive').click(); expect(page.locator('#archiveView')).to_contain_text('A historical response')
                            page.locator('#nav-consult').click()
                            expect(page.locator('#consultFollow')).to_contain_text('Follow-ups · 0')
                            schedule_follow('#consultFollow','Verify outcome')
                            open_workspace(a)
                            expect(page.locator('#consultFollow')).to_contain_text('1 overdue')
                            page.locator('#consultFollow').click()
                            page.locator('#followList button').first.click()
                            expect(page.locator('#followHistory')).to_contain_text('Review draft')
                            page.locator('#followAction').select_option('completed')
                            page.locator('#followNote').fill('Principal confirmed delivery')
                            page.locator('#saveFollow').click()
                            expect(page.locator('#followList')).to_contain_text('Principal reported complete')
                            expect(page.locator('#followSummary')).to_contain_text('Overdue 0')
                            page.locator('#closeFollow').click()
                            with page.expect_download() as downloaded: page.locator('#export').click()
                            data=json.loads(Path(downloaded.value.path()).read_text(encoding='utf-8')); assert any(x.get('body')=='A revised decision' and x.get('status')=='principal-approved' for x in data['artifacts']); assert data['workspace']['id']==a['id']; assert all(x.get('organizationId')==a['id'] for x in data['artifacts']); assert f'A private fixture {width}' in json.dumps(data); assert 'B private fixture' not in json.dumps(data); assert f'A private fixture {390 if width==1280 else 1280}' not in json.dumps(data)
                            approved = [x for x in data['artifacts'] if x.get('type') == 'decision']
                            assert len(approved) == 1 and approved[0]['revision'] == 3
                            assert len(data['decisionEvents']) == 1
                            event = data['decisionEvents'][0]
                            assert event['artifactId'] == approved[0]['artifactId'] and event['revision'] == 3
                            assert event['action'] == 'principal-approved' and event['at']
                            assert [x['status'] for x in data['followUps']]==['scheduled','scheduled','completed']
                            assert all(x['artifactId']==approved[0]['artifactId'] for x in data['followUps'])
                            page.locator('#nav-artifacts').click()
                            decision.locator('summary').filter(has_text='Decision audit trail').click()
                            expect(decision.locator('ol')).to_contain_text('Principal confirmed delivery')
                            page.locator('#nav-settings').click()
                            expect(page.locator('#providerStatus')).to_contain_text('OpenRouter · Not configured (no API key)')
                            expect(page.locator('#providerStatus')).to_contain_text('Claude (Anthropic) · Not configured (no API key)')
                            expect(page.locator('#modelSearch')).to_be_visible()
                            expect(page.locator('#saveAllRoutes')).to_be_visible()
                            page.locator('#nav-organization').click()
                            page.locator('summary', has_text='Voluntary capability').click()
                            page.locator('#talentParticipantLabel').fill('Staff Engineer')
                            page.locator('#talentEvidence').fill(f'A talent evidence {width}')
                            expect(page.locator('#prepareTalentInterview')).to_be_disabled()
                            expect(page.locator('#saveTalentProfile')).to_be_disabled()
                            page.locator('#talentConsent').check()
                            expect(page.locator('#prepareTalentInterview')).to_be_enabled()
                            expect(page.locator('#saveTalentProfile')).to_be_enabled()
                            page.locator('#saveTalentProfile').click()
                            expect(page.locator('#talentStatus')).to_contain_text('Saved consented discovery notes')
                            page.locator('#clearTalentInterview').click()
                            expect(page.locator('#talentConsent')).not_to_be_checked()
                            open_workspace(b)
                            expect(page.locator('#consultFollow')).to_contain_text('Follow-ups · 1')
                            with page.expect_download() as second: page.locator('#export').click()
                            assert json.loads(Path(second.value.path()).read_text())['followUps']==[]
                            page.locator('#nav-knowledge').click(); expect(page.locator('#knowledgeList')).to_contain_text(f'B private fixture {width}'); expect(page.locator('#knowledgeList')).not_to_contain_text('A private fixture'); expect(page.locator('#knowledgeList')).not_to_contain_text('Voluntary capability discovery'); assert not errors,errors; assert not external,external
                            journeys.append({'viewport':[width,height],'status':'PASS','dialogs':dialogs})
                            page.close()
                        print(json.dumps({'status':'PASS','browser':browser.version,'viewports':[[1280,900],[390,844]],'journeys':journeys,'captures':sorted(p.name for p in evidence.glob('*.png')) if evidence is not None else [],'scope':'offline actual UI; no inference, assistive technology or release approval'}))
                        return 0
                    finally: browser.close()
            finally:
                child.terminate()
                try: child.wait(timeout=5)
                except subprocess.TimeoutExpired: child.kill(); child.wait(timeout=5)
                log.seek(0); print(log.read(),file=sys.stderr)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--capture', action='store_true', help='Save viewport screenshots of the six existing views under an exclusive ignored local/browser-* directory')
    sys.exit(main(parser.parse_args().capture))
