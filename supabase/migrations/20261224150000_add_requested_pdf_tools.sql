insert into public.pdf_tools(slug, name, description, category, sort_order, enabled, maintenance_message)
values
  ('pdf-to-word', 'PDF to Word', 'Convert PDF content into an editable Word document.', 'Convert', 13, false, 'PDF to Word conversion is coming soon.'),
  ('pdf-to-powerpoint', 'PDF to PowerPoint', 'Convert PDF pages into PowerPoint slides.', 'Convert', 14, false, 'PDF to PowerPoint conversion is coming soon.'),
  ('pdf-to-excel', 'PDF to Excel', 'Extract PDF content into an Excel workbook.', 'Convert', 15, false, 'PDF to Excel conversion is coming soon.'),
  ('word-to-pdf', 'Word to PDF', 'Convert Word documents into PDF files.', 'Convert', 16, false, 'Word to PDF conversion is coming soon.'),
  ('powerpoint-to-pdf', 'PowerPoint to PDF', 'Convert PowerPoint presentations into PDF files.', 'Convert', 17, false, 'PowerPoint to PDF conversion is coming soon.'),
  ('excel-to-pdf', 'Excel to PDF', 'Convert Excel workbooks into PDF files.', 'Convert', 18, false, 'Excel to PDF conversion is coming soon.'),
  ('jpg-to-pdf', 'JPG to PDF', 'Turn JPG images into a PDF file.', 'Convert', 19, true, null),
  ('html-to-pdf', 'HTML to PDF', 'Convert an HTML document into a PDF file.', 'Convert', 20, false, 'HTML to PDF conversion is coming soon.'),
  ('unlock-pdf', 'Unlock PDF', 'Remove a password from a PDF you are authorized to use.', 'Security', 21, false, 'PDF unlocking is coming soon.'),
  ('protect-pdf', 'Protect PDF', 'Protect a PDF with a password.', 'Security', 22, false, 'PDF password protection is coming soon.'),
  ('crop-pdf', 'Crop PDF', 'Crop PDF page margins and visible content.', 'Edit', 23, false, 'PDF cropping is coming soon.'),
  ('translate-pdf', 'Translate PDF', 'Translate PDF text into another language.', 'Convert', 24, false, 'PDF translation is coming soon.'),
  ('sign-pdf', 'Sign PDF', 'Add a signature to a PDF document.', 'Edit', 25, false, 'PDF signing is coming soon.')
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    category = excluded.category,
    sort_order = excluded.sort_order,
    enabled = excluded.enabled,
    maintenance_message = excluded.maintenance_message;
