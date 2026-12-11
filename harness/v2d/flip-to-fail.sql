-- V2(d)-3: origins that pass classic CWV but fail with soft navs: which metric newly fails, by share bucket.
WITH base AS (
  SELECT
    SAFE_DIVIDE(navigation_types_sn_soft_navigate,
      IFNULL(navigation_types_sn_navigate,0) + IFNULL(navigation_types_sn_navigate_cache,0)
      + IFNULL(navigation_types_sn_reload,0) + IFNULL(navigation_types_sn_restore,0)
      + IFNULL(navigation_types_sn_back_forward,0) + IFNULL(navigation_types_sn_back_forward_cache,0)
      + IFNULL(navigation_types_sn_prerender,0) + IFNULL(navigation_types_sn_soft_navigate,0)) AS share,
    p75_lcp, p75_lcp_sn, p75_inp, p75_inp_sn, p75_cls, p75_cls_sn
  FROM `chrome-ux-report.materialized.device_summary`
  WHERE yyyymm = @yyyymm AND device = @device
    AND p75_lcp IS NOT NULL AND p75_lcp_sn IS NOT NULL AND p75_inp IS NOT NULL
    AND p75_inp_sn IS NOT NULL AND p75_cls IS NOT NULL AND p75_cls_sn IS NOT NULL
), f AS (
  SELECT *,
    CASE WHEN share IS NULL THEN '9: unknown' WHEN share = 0 THEN '0: none' WHEN share < 0.5 THEN '1: 0-50%' ELSE '2: >=50%' END AS bucket
  FROM base
  WHERE p75_lcp <= 2500 AND p75_inp <= 200 AND p75_cls <= 0.1
    AND NOT (p75_lcp_sn <= 2500 AND p75_inp_sn <= 200 AND p75_cls_sn <= 0.1)
)
SELECT bucket, COUNT(*) AS flips,
  COUNTIF(p75_lcp_sn > 2500) AS lcp_fail, COUNTIF(p75_inp_sn > 200) AS inp_fail, COUNTIF(p75_cls_sn > 0.1) AS cls_fail,
  APPROX_QUANTILES(p75_lcp_sn - p75_lcp, 100)[OFFSET(50)] AS med_d_lcp,
  APPROX_QUANTILES(p75_inp_sn - p75_inp, 100)[OFFSET(50)] AS med_d_inp,
  ROUND(APPROX_QUANTILES(p75_cls_sn - p75_cls, 100)[OFFSET(50)], 3) AS med_d_cls,
  APPROX_QUANTILES(p75_lcp, 100)[OFFSET(50)] AS med_lcp_classic,
  APPROX_QUANTILES(p75_inp, 100)[OFFSET(50)] AS med_inp_classic
FROM f GROUP BY ROLLUP(bucket) ORDER BY bucket
