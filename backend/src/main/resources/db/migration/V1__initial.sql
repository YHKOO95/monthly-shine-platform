create table image_assets (
    id uuid primary key,
    storage_key varchar(255) not null unique,
    original_name varchar(255) not null,
    created_at timestamp with time zone not null
);
create table issues (
    id uuid primary key,
    title varchar(100) not null,
    issue_year integer not null,
    issue_month integer not null,
    description varchar(5000) not null,
    published boolean not null,
    updated_at timestamp with time zone not null
);
create table cards (
    id uuid primary key,
    issue_id uuid not null references issues(id) on delete cascade,
    page_order integer not null,
    asset_id uuid not null references image_assets(id),
    alt varchar(200) not null,
    description varchar(5000) not null
);
create table card_links (
    id uuid primary key,
    card_id uuid not null references cards(id) on delete cascade,
    link_order integer not null,
    label varchar(80) not null,
    url varchar(2000) not null
);
create index idx_issues_publication on issues(published, issue_year, issue_month);
create index idx_cards_issue on cards(issue_id, page_order);
create index idx_links_card on card_links(card_id, link_order);
