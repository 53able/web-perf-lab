-- V2(d)-5: the announcement's bucket (soft-nav share 75-100%), good-rate per metric, classic vs _sn.
WITH base AS (
  SELECT device,
    SAFE_DIVIDE(navigation_types_sn_soft_navigate,
      IFNULL(navigation_types_sn_navigate,0) + IFNULL(navigation_types_sn_navigate_cache,0)
      + IFNULL(navigation_types_sn_reload,0) + IFNULL(navigation_types_sn_restore,0)
      + IFNULL(navigation_types_sn_back_forward,0) + IFNULL(navigation_types_sn_back_forward_cache,0)
      + IFNULL(navigation_types_sn_prerender,0) + IFNULL(navigation_types_sn_soft_navigate,0)) AS share,
    p75_lcp, p75_lcp_sn, p75_inp, p75_inp_sn, p75_cls, p75_cls_sn
  FROM `chrome-ux-report.materialized.device_summary`
  WHERE yyyymm = 202611 AND device IN ('phone','desktop')
)
SELECT device, COUNT(*) AS origins,
  ROUND(COUNTIF(p75_lcp <= 2500) / COUNTIF(p75_lcp IS NOT NULL) * 100, 1) AS lcp_good,
  ROUND(COUNTIF(p75_lcp_sn <= 2500) / COUNTIF(p75_lcp_sn IS NOT NULL) * 100, 1) AS lcp_good_sn,
  ROUND(COUNTIF(p75_inp <= 200) / COUNTIF(p75_inp IS NOT NULL) * 100, 1) AS inp_good,
  ROUND(COUNTIF(p75_inp_sn <= 200) / COUNTIF(p75_inp_sn IS NOT NULL) * 100, 1) AS inp_good_sn,
  ROUND(COUNTIF(p75_cls <= 0.1) / COUNTIF(p75_cls IS NOT NULL) * 100, 1) AS cls_good,
  ROUND(COUNTIF(p75_cls_sn <= 0.1) / COUNTIF(p75_cls_sn IS NOT NULL) * 100, 1) AS cls_good_sn
FROM base WHERE share >= 0.75
GROUP BY device ORDER BY device
