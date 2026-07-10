# Analytics Sample Queries

## Total Views (Business)

```sql
select count(*) as total_views
from listing_views
where business_id = $1
  and created_at between $2 and $3;
```

## Total Views (Per Listing)

```sql
select listing_id, count(*) as views
from listing_views
where business_id = $1
  and created_at between $2 and $3
group by listing_id
order by views desc;
```

## Total Transactions (Product + Service)

```sql
with product_tx as (
  select count(*)::int as total
  from orders
  where business_id = $1
    and status = 'completed'
    and completed_at between $2 and $3
),
service_tx as (
  select count(distinct q.id)::int as total
  from quotes q
  join service_conversations sc on sc.id = q.conversation_id
  join service_milestones sm on sm.quote_id = q.id
  where sc.business_id = $1
    and sm.status = 'accepted'
    and sm.completed_at between $2 and $3
)
select (select total from product_tx) + (select total from service_tx) as total_transactions;
```

## Revenue

```sql
with product_revenue as (
  select coalesce(sum(total_amount), 0)::numeric as total
  from orders
  where business_id = $1
    and status = 'completed'
    and completed_at between $2 and $3
),
service_revenue as (
  select coalesce(sum(sm.amount), 0)::numeric as total
  from service_milestones sm
  join quotes q on q.id = sm.quote_id
  join service_conversations sc on sc.id = q.conversation_id
  where sc.business_id = $1
    and sm.status = 'accepted'
    and sm.completed_at between $2 and $3
)
select (select total from product_revenue) + (select total from service_revenue) as revenue;
```

## Cost Of Sales and Breakdown

```sql
select coalesce(sum(total_cost), 0) as total_cost_of_sales
from cost_entries
where business_id = $1
  and entry_date between $2 and $3;
```

```sql
select ci.id, ci.name, ci.unit, coalesce(sum(ce.total_cost), 0) as total_cost
from cost_entries ce
join cost_items ci on ci.id = ce.cost_item_id
where ce.business_id = $1
  and ce.entry_date between $2 and $3
group by ci.id, ci.name, ci.unit
order by total_cost desc;
```

## Conversion Rate

```sql
with views as (
  select count(*)::numeric as total
  from listing_views
  where business_id = $1 and created_at between $2 and $3
),
tx as (
  select count(*)::numeric as total
  from orders
  where business_id = $1 and status = 'completed' and completed_at between $2 and $3
)
select case when views.total = 0 then 0 else (tx.total / views.total) * 100 end as conversion_rate
from views, tx;
```

## Response Rate

```sql
select
  count(*) filter (where first_business_reply_at is not null)::numeric
  / nullif(count(*)::numeric, 0) * 100 as response_rate
from service_conversations
where business_id = $1
  and created_at between $2 and $3;
```

## Average Rating and Distribution

```sql
select
  coalesce(avg(rating), 0) as average_rating,
  count(*) as total_reviews
from reviews
where business_id = $1
  and created_at between $2 and $3;
```

```sql
select rating, count(*) as total
from reviews
where business_id = $1
  and created_at between $2 and $3
group by rating
order by rating;
```

## Trend Grouping (Day/Week/Month)

```sql
select date_trunc($4, created_at) as bucket, count(*) as views
from listing_views
where business_id = $1
  and created_at between $2 and $3
group by bucket
order by bucket;
```
