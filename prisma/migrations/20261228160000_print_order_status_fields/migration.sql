-- Only the live company template changes. Project snapshots stay immutable.
UPDATE "Organization" AS o
SET "tradeTemplate" = o."tradeTemplate" || jsonb_build_object(
  'revision', (o."tradeTemplate"->>'revision')::integer + 1,
  'fields', (
    SELECT jsonb_agg(field || jsonb_build_object('order', position - 1) ORDER BY position)
    FROM (
      SELECT field, row_number() OVER (ORDER BY sort_order, extra) AS position
      FROM (
        SELECT f AS field, (f->>'order')::integer AS sort_order, 0 AS extra
        FROM jsonb_array_elements(o."tradeTemplate"->'fields') f
        UNION ALL
        SELECT addition, (delivery->>'order')::integer, ordinal
        FROM jsonb_array_elements(o."tradeTemplate"->'fields') delivery
        CROSS JOIN jsonb_array_elements('[{"key": "paymentStatus", "labelEn": "Payment", "labelZhTw": "收款狀態", "type": "choice", "required": false, "hidden": false, "locked": false, "assistant": false, "choices": [{"key": "unpaid", "labelEn": "Unpaid", "labelZhTw": "未收款"}, {"key": "deposit", "labelEn": "Deposit received", "labelZhTw": "已收訂金"}, {"key": "paid", "labelEn": "Paid", "labelZhTw": "已收款"}]}, {"key": "invoiceStatus", "labelEn": "Invoice", "labelZhTw": "發票", "type": "choice", "required": false, "hidden": false, "locked": false, "assistant": false, "choices": [{"key": "not-issued", "labelEn": "Not issued", "labelZhTw": "未開"}, {"key": "issued", "labelEn": "Issued", "labelZhTw": "已開"}]}]'::jsonb)
          WITH ORDINALITY AS additions(addition, ordinal)
        WHERE delivery->>'key' = 'deliveryMethod'
          AND NOT (o."tradeTemplate"->'fields' @> jsonb_build_array(jsonb_build_object('key', addition->>'key')))
      ) expanded
    ) numbered
  )
)
WHERE o."tradeTemplate"->>'key' IN ('print-shop', 'industrial-print')
  AND NOT (o."tradeTemplate"->'fields' @> '[{"key":"paymentStatus"},{"key":"invoiceStatus"}]'::jsonb);
