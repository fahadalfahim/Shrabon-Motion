-- Allow DBBL Rocket ('rocket') MFS alongside bKash and Nagad in PostgreSQL constraints
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_method_check;
ALTER TABLE payments ADD CONSTRAINT payments_method_check
  CHECK (method IN ('cash', 'bkash', 'nagad', 'rocket', 'bank_transfer', 'sslcommerz', 'card'));

ALTER TABLE refunds DROP CONSTRAINT IF EXISTS refunds_method_check;
ALTER TABLE refunds ADD CONSTRAINT refunds_method_check
  CHECK (method IN ('cash', 'bkash', 'nagad', 'rocket', 'bank_transfer', 'sslcommerz', 'card'));
