insert into public.pdf_tools(slug, name, description, category, sort_order)
values ('edit', 'Edit PDF', 'Add text to a selected page of a PDF in your browser.', 'Edit', 10)
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    category = excluded.category,
    sort_order = excluded.sort_order;
