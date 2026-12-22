# Slooze Kitchen architecture

## Request flow

```mermaid
flowchart LR
  Web["Next.js and Apollo Client"] -->|"Bearer token and GraphQL"| API["NestJS GraphQL API"]
  Web -->|"Email/password sign-in in hosted mode"| Auth["Supabase Auth"]
  API -->|"Verify Supabase access token"| Auth
  API -->|"Prisma queries and transactions"| PG[("PostgreSQL · slooze schema")]
```

Local demo mode signs short-lived sessions for the six seeded profiles. The API binds to loopback in this mode and requires a local signing secret. Hosted mode looks up verified Supabase subjects in the application profiles. GraphQL controls application data access, including by-ID queries. The private `slooze` schema stays outside Supabase Data API exposure.

## Data and permissions

A restaurant belongs to India or the United States. A menu item belongs to one restaurant. An order references its creator and restaurant, and its items store a price snapshot. Restaurant country defines order scope. A payment method belongs to a country, and each payment references one order and snapshots the method label and demo digits.

| Operation | Admin | Manager | Member |
| --- | --- | --- | --- |
| Browse catalog and create drafts | Both countries | Assigned country | Assigned country |
| View orders | Both countries | Assigned country | Own orders in assigned country |
| Edit a draft | Own draft | Own draft in assigned country | Own draft in assigned country |
| Checkout and cancel | Both countries | Assigned country | Forbidden |
| Manage payment methods | Both countries | Forbidden | Forbidden |

## Order lifecycle

- **Draft.** The API validates the restaurant, line quantities, and menu ownership before persisting server-priced items.
- **Paid.** An Admin or same-country Manager selects an active method for the order country. The API revalidates availability and price, checks the order version, and inserts one simulated receipt in the same transaction.
- **Canceled.** An Admin or same-country Manager can cancel a draft or paid order. Canceling a paid order records a simulated refund timestamp and preserves the receipt. A repeated cancellation returns the recorded result.

The order version prevents a concurrent draft edit, checkout, or cancellation from overwriting a completed transition. The payment primary key permits a single receipt per order. Checkout retries with the same method return the existing paid order once the winning transaction commits.

## Database history

| Migration | Schema change |
| --- | --- |
| `0001_init_catalog_and_roles` | Roles, country assignments, profiles, restaurants, and menu items |
| `0002_add_draft_orders` | Orders, priced line items, status, and version |
| `0003_add_simulated_payments` | Country-scoped payment methods and one simulated receipt per order |

Prisma applies committed SQL with `migrate deploy`. Append future schema changes in a new numbered directory and commit the SQL with its Prisma schema changes. The seed is separately repeatable and contains mock business data.

## Catalog photography

The six images in [the food asset directory](../apps/web/public/food) are cropped WebP files from a contact sheet produced with ImageGen's built-in tool.

> Photorealistic editorial restaurant food photography contact sheet, landscape 3:2 with EXACTLY six rectangular photos in a strict evenly sized 3-column by 2-row grid, edge-to-edge, no margins, no gutters, no framing. Each dish centered within its individual cell with ample surrounding visual breathing room, no elements crossing cells. Top-left: rich butter chicken in a dark brass bowl with naan and green herbs, terracotta tabletop. Top-center: golden masala dosa and tiny bowls of chutney on dark green banana leaf. Top-right: Bombay street food vada pav sliders and lime on cobalt ceramic. Bottom-left: classic smash burger with fries on red checked paper. Bottom-center: Neapolitan margherita pizza overhead on deep charcoal. Bottom-right: vibrant salmon grain bowl with avocado and herbs on cream ceramic. Premium magazine food styling, natural varied light, authentic photographic texture, punchy warm color, quiet backgrounds. Pure photography, no text, typography, logos, graphic decorations, interfaces or borders.
