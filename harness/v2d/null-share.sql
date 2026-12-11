-- V2(d)-4: rows where other sn_* navigation types exist but soft_navigate is NULL (would be 0 soft navs?).
SELECT device,
  COUNTIF(navigation_types_sn_soft_navigate IS NOT NULL) AS soft_not_null,
  COUNTIF(navigation_types_sn_soft_navigate IS NULL AND navigation_types_sn_navigate IS NOT NULL) AS soft_null_but_nav,
  COUNTIF(navigation_types_sn_navigate IS NULL AND navigation_types_navigate IS NOT NULL) AS sn_nav_null_but_classic_nav,
  COUNTIF(navigation_types_navigate IS NULL) AS classic_nav_null
FROM `chrome-ux-report.materialized.device_summary`
WHERE yyyymm = 202611 AND device IN ('phone','desktop')
GROUP BY device ORDER BY device
