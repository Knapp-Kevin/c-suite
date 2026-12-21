"""Adversarial README walkthrough with two organizations and no credentials."""
import os
import re
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

launcher = runpy.run_path(str(Path(__file__).with_name("qualify-first-use.py")))


def exercise(browser, profile, width, height):
    errors = []
    for company, context in [("Example Company", "Fictional onboarding exercise"),
                             ("Decoy Company", "Decoy context"), (None, None)]:
        proc, origin = launcher["start_launcher"](profile, launcher["free_port"](), launcher["free_port"]())
        try:
            page = browser.new_page(viewport={"width": width, "height": height}, service_workers="block")
            page.set_default_timeout(5000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin + "/")
                       else (errors.append(r.request.url), r.abort()))
            page.on("dialog", lambda d: d.accept())
            page.goto(origin)

            def click(name):
                page.get_by_role("button", name=name, exact=True).click()

            def field(name):
                return page.get_by_label(name, exact=True)

            click("Workspace")
            if company:
                field("Company name").fill(company)
                field("Current context").fill(context)
                click("Create saved workspace")
                expect(page.get_by_text(company + " workspace", exact=True)).to_be_visible()
                click("Documents")
                page.get_by_text("Paste text instead", exact=True).click()
                field("Source title").fill("Example operating constraint")
                field("Source text").fill("This fictional company has one engineer." if company == "Example Company"
                                          else "This fictional company has fifty engineers.")
                click("Add knowledge source")
                expect(page.get_by_role("heading", name="Example operating constraint", exact=True)).to_be_visible()
            else:
                click("List saved workspaces")
                saved = page.get_by_role("combobox", name="Saved workspaces")
                expect(saved.get_by_role("option")).to_have_count(3)
                for name, expected in [("Decoy Company", "Decoy context"),
                                       ("Example Company", "Fictional onboarding exercise")]:
                    label = saved.get_by_role("option", name=re.compile("^" + name + " ·")).text_content()
                    saved.select_option(label=label)
                    click("Open selected workspace")
                    expect(page.get_by_text(name + " workspace", exact=True)).to_be_visible()
                    click("Workspace")
                    expect(field("Current context")).to_have_value(expected)
                    click("Documents")
                    expect(page.get_by_role("heading", name="Example operating constraint", exact=True)).to_be_visible()
                    source = page.get_by_role("article").filter(has_text="Example operating constraint")
                    expect(source).to_contain_text("one engineer." if name == "Example Company" else "fifty engineers.")
                    expect(source).not_to_contain_text("fifty engineers." if name == "Example Company" else "one engineer.")
                    click("Workspace")
                    click("List saved workspaces")
                click("Consult")
                field("Message to the board").fill("Assess the staffing constraint.")
                expect(page.get_by_role("button", name="Send", exact=True)).to_be_disabled()
            page.wait_for_load_state("networkidle")
            page.unroute_all(behavior="wait")
            page.close()
        finally:
            launcher["stop_launcher"](proc)
    if errors:
        raise AssertionError(errors)
    print(width, height, "PASS")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("C_SUITE_CHROMIUM") or None)
        for size in ((1280, 900), (390, 844)):
            with TemporaryDirectory() as directory:
                exercise(browser, Path(directory), *size)
        browser.close()
