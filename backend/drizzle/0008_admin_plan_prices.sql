ALTER TABLE app.regional_prices ADD COLUMN plan_code text NOT NULL DEFAULT 'premium' REFERENCES app.plans(code);
CREATE INDEX regional_price_plan ON app.regional_prices(plan_code);
