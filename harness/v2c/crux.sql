-- V2(c): same as V2(b), but the soft-nav share is normalized within the device.
-- In materialized.device_summary, navigation_types_* fractions are shares of the origin's
-- page views across ALL devices (they sum to ~1 over phone+desktop+tablet), so V2(b)
-- understated the per-device share. Here sn_share = soft_navigate / sum(all sn_* types) for the row.
-- Source: chrome-ux-report.materialized.device_summary. Parameters: @yyyymm (INT64), @device (STRING).
-- bq query --use_legacy_sql=false --parameter=yyyymm:INT64:202611 --parameter=device:STRING:phone < crux.sql
WITH base AS (
  SELECT origin, rank,
    SAFE_DIVIDE(navigation_types_sn_soft_navigate,
      IFNULL(navigation_types_sn_navigate,0) + IFNULL(navigation_types_sn_navigate_cache,0)
      + IFNULL(navigation_types_sn_reload,0) + IFNULL(navigation_types_sn_restore,0)
      + IFNULL(navigation_types_sn_back_forward,0) + IFNULL(navigation_types_sn_back_forward_cache,0)
      + IFNULL(navigation_types_sn_prerender,0) + IFNULL(navigation_types_sn_soft_navigate,0)) AS sn_share,
    p75_lcp, p75_lcp_sn, p75_inp, p75_inp_sn, p75_cls, p75_cls_sn
  FROM `chrome-ux-report.materialized.device_summary`
  WHERE yyyymm = @yyyymm AND device = @device
    AND p75_lcp IS NOT NULL AND p75_lcp_sn IS NOT NULL
    AND p75_cls IS NOT NULL AND p75_cls_sn IS NOT NULL
    AND p75_inp IS NOT NULL AND p75_inp_sn IS NOT NULL
), b AS (
  SELECT *,
    CASE WHEN sn_share IS NULL THEN '9: unknown (NULL)' WHEN sn_share = 0 THEN '0: none'
         WHEN sn_share < 0.1 THEN '1: <10%'
         WHEN sn_share < 0.3 THEN '2: 10-30%'
         WHEN sn_share < 0.5 THEN '3: 30-50%'
         ELSE '4: >=50%' END AS bucket,
    (p75_lcp <= 2500 AND p75_inp <= 200 AND p75_cls <= 0.1) AS pass_classic,
    (p75_lcp_sn <= 2500 AND p75_inp_sn <= 200 AND p75_cls_sn <= 0.1) AS pass_sn
  FROM base
)
SELECT bucket, COUNT(*) AS origins,
  ROUND(AVG(CAST(pass_classic AS INT64)) * 100, 1) AS pass_classic_pct,
  ROUND(AVG(CAST(pass_sn AS INT64)) * 100, 1) AS pass_sn_pct,
  COUNTIF(pass_classic AND NOT pass_sn) AS flip_to_fail,
  COUNTIF(NOT pass_classic AND pass_sn) AS flip_to_pass,
  ROUND(AVG(CAST(p75_lcp <= 2500 AS INT64)) * 100, 1) AS lcp_good_classic,
  ROUND(AVG(CAST(p75_lcp_sn <= 2500 AS INT64)) * 100, 1) AS lcp_good_sn,
  ROUND(AVG(CAST(p75_inp <= 200 AS INT64)) * 100, 1) AS inp_good_classic,
  ROUND(AVG(CAST(p75_inp_sn <= 200 AS INT64)) * 100, 1) AS inp_good_sn,
  ROUND(AVG(CAST(p75_cls <= 0.1 AS INT64)) * 100, 1) AS cls_good_classic,
  ROUND(AVG(CAST(p75_cls_sn <= 0.1 AS INT64)) * 100, 1) AS cls_good_sn,
  APPROX_QUANTILES(p75_lcp_sn - p75_lcp, 100)[OFFSET(50)] AS med_d_lcp_ms,
  APPROX_QUANTILES(p75_inp_sn - p75_inp, 100)[OFFSET(50)] AS med_d_inp_ms,
  ROUND(APPROX_QUANTILES(p75_cls_sn - p75_cls, 100)[OFFSET(50)], 3) AS med_d_cls
FROM b
GROUP BY ROLLUP(bucket)
ORDER BY bucket
