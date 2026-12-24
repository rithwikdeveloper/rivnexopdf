insert into public.pdf_tools(slug, name, description, category, sort_order)
values ('ocr', 'OCR PDF', 'Make scanned PDFs searchable with browser-based English OCR.', 'Convert', 11)
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    category = excluded.category,
    sort_order = excluded.sort_order;
