-- V2(d)-2: are _sn columns populated in the October 2026 table?
SELECT yyyymm, device, COUNT(*) AS rows_, COUNTIF(p75_lcp_sn IS NOT NULL) AS lcp_sn, COUNTIF(p75_inp_sn IS NOT NULL) AS inp_sn,
  COUNTIF(p75_cls_sn IS NOT NULL) AS cls_sn, COUNTIF(navigation_types_sn_soft_navigate IS NOT NULL) AS share_sn
FROM `chrome-ux-report.materialized.device_summary`
WHERE yyyymm BETWEEN 202601 AND 202611 AND device = 'phone'
GROUP BY yyyymm, device ORDER BY yyyymm
