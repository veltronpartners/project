-- Optional KPI grouping: a KPI can have sub-KPIs nested under it
-- (e.g. "Media reach: 5,000 businesses" as the parent, with "Email opens",
-- "Billing: 12,000" etc. as children). Top-level KPIs simply leave this null.
alter table portfolio_kpis
  add column if not exists parent_kpi_id uuid references portfolio_kpis(id) on delete cascade;

create index if not exists idx_portfolio_kpis_parent on portfolio_kpis(parent_kpi_id);
