-- SUPERSEDED by harness/v2c/crux.sql: the soft-nav share here is NOT normalized within the device
-- (navigation_types_* are fractions across all devices). Kept for the record.
-- V2(b) check: origins with no soft navs. Split NULL share vs exactly 0, and count unchanged p75.
SELECT IF(navigation_types_sn_soft_navigate IS NULL, 'share NULL', 'share = 0') AS grp, COUNT(*) origins,
  ROUND(AVG(CAST(p75_lcp = p75_lcp_sn AS INT64))*100,1) lcp_same_pct,
  ROUND(AVG(CAST(p75_inp = p75_inp_sn AS INT64))*100,1) inp_same_pct,
  ROUND(AVG(CAST(p75_cls = p75_cls_sn AS INT64))*100,1) cls_same_pct,
  ROUND(AVG(CAST(p75_lcp_sn < p75_lcp AS INT64))*100,1) lcp_better_pct,
  ROUND(AVG(CAST(p75_lcp_sn > p75_lcp AS INT64))*100,1) lcp_worse_pct,
  ROUND(AVG(navigation_types_navigate),3) avg_nav_share_classic,
  ROUND(AVG(navigation_types_sn_navigate),3) avg_nav_share_sn
FROM `chrome-ux-report.materialized.device_summary`
WHERE yyyymm = @yyyymm AND device = @device
  AND p75_lcp IS NOT NULL AND p75_lcp_sn IS NOT NULL AND p75_cls IS NOT NULL AND p75_cls_sn IS NOT NULL
  AND p75_inp IS NOT NULL AND p75_inp_sn IS NOT NULL
  AND (navigation_types_sn_soft_navigate IS NULL OR navigation_types_sn_soft_navigate = 0)
GROUP BY grp
