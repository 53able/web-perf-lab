-- V2(d)-1: share of origins with soft-nav share > 50% under several denominators (phone/desktop, one month).
WITH t AS (
  SELECT device,
    SAFE_DIVIDE(navigation_types_sn_soft_navigate,
      IFNULL(navigation_types_sn_navigate,0) + IFNULL(navigation_types_sn_navigate_cache,0)
      + IFNULL(navigation_types_sn_reload,0) + IFNULL(navigation_types_sn_restore,0)
      + IFNULL(navigation_types_sn_back_forward,0) + IFNULL(navigation_types_sn_back_forward_cache,0)
      + IFNULL(navigation_types_sn_prerender,0) + IFNULL(navigation_types_sn_soft_navigate,0)) AS share,
    navigation_types_sn_soft_navigate AS raw_share,
    (p75_lcp IS NOT NULL AND p75_lcp_sn IS NOT NULL AND p75_inp IS NOT NULL AND p75_inp_sn IS NOT NULL
     AND p75_cls IS NOT NULL AND p75_cls_sn IS NOT NULL) AS all3
  FROM `chrome-ux-report.materialized.device_summary`
  WHERE yyyymm = @yyyymm AND device IN ('phone','desktop')
)
SELECT device,
  COUNT(*) AS all_rows,
  COUNTIF(share IS NOT NULL) AS known,
  COUNTIF(share > 0.5) AS gt50,
  ROUND(COUNTIF(share > 0.5) / COUNTIF(share IS NOT NULL) * 100, 1) AS pct_of_known,
  ROUND(COUNTIF(share > 0.5) / COUNT(*) * 100, 1) AS pct_of_all_rows,
  ROUND(COUNTIF(all3 AND share > 0.5) / COUNTIF(all3 AND share IS NOT NULL) * 100, 1) AS pct_of_known_all3,
  ROUND(COUNTIF(raw_share > 0.5) / COUNTIF(raw_share IS NOT NULL) * 100, 1) AS raw_pct_of_known,
  ROUND(COUNTIF(share < 0.05) / COUNTIF(share IS NOT NULL) * 100, 1) AS lt5_pct_of_known
FROM t GROUP BY device ORDER BY device
