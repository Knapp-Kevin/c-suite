//! Zero-dependency native Rust cash-flow kernel with exact Stage 2 parity to `src/scenario-cashflow.mjs`.
//! Hypothetical cash-flow model only: no register, provider, or storage coupling.

pub const MAX_CENTS: i64 = 1_000_000_000_000;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CashflowAssumption {
    pub value: i64,
    pub unit: String,
    pub provenance: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CashflowAssumptions {
    pub opening_cash: CashflowAssumption,
    pub monthly_receipts: CashflowAssumption,
    pub monthly_payments: CashflowAssumption,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CashflowInput {
    pub kind: String,
    pub months: u8,
    pub assumptions: CashflowAssumptions,
    pub receipt_decline_bps: u16,
    pub payment_increase_bps: u16,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CashflowAlternative {
    pub assumptions: Option<CashflowAssumptions>,
    pub receipt_decline_bps: Option<u16>,
    pub payment_increase_bps: Option<u16>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TimelinePoint {
    pub month: u8,
    pub receipts: i64,
    pub payments: i64,
    pub closing_cash: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CashflowResult {
    pub scenario_id: String,
    pub hypothetical: bool,
    pub unit: &'static str,
    pub timeline: Vec<TimelinePoint>,
    pub closing_cash: i64,
    pub first_negative_month: Option<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CashflowComparison {
    pub result: CashflowResult,
    pub closing_cash_delta: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct CompareCashflowOutput {
    pub baseline: CashflowResult,
    pub comparisons: Vec<CashflowComparison>,
}

fn validate_assumption<'a>(a: &'a CashflowAssumption, field: &str) -> Result<&'a CashflowAssumption, String> {
    if a.unit != "USD-cent" || a.provenance.trim().is_empty() || a.provenance.len() > 500 {
        return Err(format!("{field} unit/provenance"));
    }
    if a.value < 0 || a.value > MAX_CENTS {
        return Err(field.to_string());
    }
    Ok(a)
}

pub fn scale_cents(cents: i64, bps: i64, round_up: bool) -> Result<i64, String> {
    if cents < 0 || cents > MAX_CENTS || bps < 0 || bps > 20_000 {
        return Err("scale_cents out of bounds".to_string());
    }
    let numerator = (cents as i128) * (bps as i128);
    let rounded = (numerator + if round_up { 9_999 } else { 0 }) / 10_000;
    i64::try_from(rounded).map_err(|_| "scale_cents overflow".to_string())
}

fn json_escape(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('"');
    for ch in s.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

fn canonical_json(input: &CashflowInput) -> String {
    let a = &input.assumptions;
    format!(
        r#"{{"kind":{},"months":{},"assumptions":{{"openingCash":{{"value":{},"unit":"USD-cent","provenance":{}}},"monthlyReceipts":{{"value":{},"unit":"USD-cent","provenance":{}}},"monthlyPayments":{{"value":{},"unit":"USD-cent","provenance":{}}}}},"receiptDeclineBps":{},"paymentIncreaseBps":{}}}"#,
        json_escape(&input.kind),
        input.months,
        a.opening_cash.value,
        json_escape(&a.opening_cash.provenance),
        a.monthly_receipts.value,
        json_escape(&a.monthly_receipts.provenance),
        a.monthly_payments.value,
        json_escape(&a.monthly_payments.provenance),
        input.receipt_decline_bps,
        input.payment_increase_bps
    )
}

/// Pure-Rust FIPS 180-4 SHA-256 so `scenario_id` matches Node's `createHash('sha256')` with zero crate dependencies.
pub fn sha256_hex(data: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    let mut msg = data.to_vec();
    let bit_len = (data.len() as u64) * 8;
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in msg.chunks_exact(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }
        let vars = [a, b, c, d, e, f, g, hh];
        for (idx, v) in vars.into_iter().enumerate() {
            h[idx] = h[idx].wrapping_add(v);
        }
    }
    let mut hex = String::with_capacity(64);
    for word in h {
        hex.push_str(&format!("{word:08x}"));
    }
    hex
}

pub fn simulate_cashflow(input: &CashflowInput) -> Result<CashflowResult, String> {
    if input.kind != "hypothetical-cashflow-v1" {
        return Err("scenario kind".to_string());
    }
    if input.months < 1 || input.months > 60 {
        return Err("months".to_string());
    }
    validate_assumption(&input.assumptions.opening_cash, "openingCash")?;
    validate_assumption(&input.assumptions.monthly_receipts, "monthlyReceipts")?;
    validate_assumption(&input.assumptions.monthly_payments, "monthlyPayments")?;
    if input.receipt_decline_bps > 10_000 {
        return Err("receiptDeclineBps".to_string());
    }
    if input.payment_increase_bps > 10_000 {
        return Err("paymentIncreaseBps".to_string());
    }

    let scenario_id = format!("hyp-{}", sha256_hex(canonical_json(input).as_bytes()));
    let receipts = scale_cents(
        input.assumptions.monthly_receipts.value,
        10_000 - (input.receipt_decline_bps as i64),
        false,
    )?;
    let payments = scale_cents(
        input.assumptions.monthly_payments.value,
        10_000 + (input.payment_increase_bps as i64),
        true,
    )?;

    let mut cash = input.assumptions.opening_cash.value;
    let mut first_negative_month: Option<u8> = None;
    let mut timeline = Vec::with_capacity(input.months as usize);
    for month in 1..=input.months {
        cash = cash
            .checked_add(receipts - payments)
            .ok_or_else(|| "cashflow overflow".to_string())?;
        if cash < 0 && first_negative_month.is_none() {
            first_negative_month = Some(month);
        }
        timeline.push(TimelinePoint {
            month,
            receipts,
            payments,
            closing_cash: cash,
        });
    }

    Ok(CashflowResult {
        scenario_id,
        hypothetical: true,
        unit: "USD-cent",
        timeline,
        closing_cash: cash,
        first_negative_month,
    })
}

pub fn compare_cashflow(
    input: &CashflowInput,
    alternatives: &[CashflowAlternative],
) -> Result<CompareCashflowOutput, String> {
    if alternatives.is_empty() || alternatives.len() > 20 {
        return Err("alternatives".to_string());
    }
    let baseline = simulate_cashflow(input)?;
    let mut seen = vec![baseline.scenario_id.clone()];
    let mut comparisons = Vec::with_capacity(alternatives.len());
    for alt in alternatives {
        let merged = CashflowInput {
            kind: input.kind.clone(),
            months: input.months,
            assumptions: alt.assumptions.clone().unwrap_or_else(|| input.assumptions.clone()),
            receipt_decline_bps: alt.receipt_decline_bps.unwrap_or(input.receipt_decline_bps),
            payment_increase_bps: alt.payment_increase_bps.unwrap_or(input.payment_increase_bps),
        };
        let result = simulate_cashflow(&merged)?;
        if seen.contains(&result.scenario_id) {
            return Err("duplicate scenario".to_string());
        }
        seen.push(result.scenario_id.clone());
        let closing_cash_delta = result.closing_cash - baseline.closing_cash;
        comparisons.push(CashflowComparison {
            result,
            closing_cash_delta,
        });
    }
    Ok(CompareCashflowOutput {
        baseline,
        comparisons,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_input() -> CashflowInput {
        CashflowInput {
            kind: "hypothetical-cashflow-v1".to_string(),
            months: 6,
            assumptions: CashflowAssumptions {
                opening_cash: CashflowAssumption {
                    value: 10_000_000,
                    unit: "USD-cent".to_string(),
                    provenance: "Q4 cash balance".to_string(),
                },
                monthly_receipts: CashflowAssumption {
                    value: 4_500_000,
                    unit: "USD-cent".to_string(),
                    provenance: "Q4 MRR".to_string(),
                },
                monthly_payments: CashflowAssumption {
                    value: 6_200_000,
                    unit: "USD-cent".to_string(),
                    provenance: "Q4 payroll & cloud".to_string(),
                },
            },
            receipt_decline_bps: 1500,
            payment_increase_bps: 500,
        }
    }

    #[test]
    fn matches_js_scenario_id_and_timeline_exactly() {
        let res = simulate_cashflow(&sample_input()).expect("valid scenario");
        assert_eq!(
            res.scenario_id,
            "hyp-7896e1c7c7b1f5e6113958c94e3698099d5f3c8125dea6c2f2bfcbf0aedee1f5"
        );
        assert_eq!(res.closing_cash, -6_110_000);
        assert_eq!(res.first_negative_month, Some(4));
        assert_eq!(res.timeline[0].receipts, 3_825_000);
        assert_eq!(res.timeline[0].payments, 6_510_000);
        assert_eq!(res.timeline[0].closing_cash, 7_315_000);
    }

    #[test]
    fn handles_zero_values_and_max_cents_boundary() {
        let mut zero = sample_input();
        zero.assumptions.opening_cash.value = 0;
        zero.assumptions.monthly_receipts.value = 0;
        zero.assumptions.monthly_payments.value = 0;
        let zres = simulate_cashflow(&zero).expect("zero scenario");
        assert_eq!(zres.closing_cash, 0);
        assert_eq!(zres.first_negative_month, None);

        let mut max_in = sample_input();
        max_in.months = 1;
        max_in.assumptions.opening_cash.value = MAX_CENTS;
        max_in.assumptions.monthly_receipts.value = MAX_CENTS;
        max_in.assumptions.monthly_payments.value = 0;
        max_in.receipt_decline_bps = 0;
        max_in.payment_increase_bps = 0;
        assert_eq!(simulate_cashflow(&max_in).unwrap().closing_cash, 2 * MAX_CENTS);

        max_in.assumptions.opening_cash.value = MAX_CENTS + 1;
        assert!(simulate_cashflow(&max_in).is_err());
    }

    #[test]
    fn rejects_adverse_inputs_and_duplicate_comparisons() {
        let base = sample_input();
        let dup = CashflowAlternative {
            assumptions: None,
            receipt_decline_bps: Some(1500),
            payment_increase_bps: Some(500),
        };
        assert!(compare_cashflow(&base, &[dup]).is_err());

        let better = CashflowAlternative {
            assumptions: None,
            receipt_decline_bps: Some(0),
            payment_increase_bps: Some(0),
        };
        let cmp = compare_cashflow(&base, &[better]).expect("valid comparison");
        assert_eq!(cmp.comparisons[0].closing_cash_delta, 5_910_000);
    }
}
