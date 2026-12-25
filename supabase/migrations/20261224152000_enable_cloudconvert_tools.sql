update public.pdf_tools
set enabled = true,
    maintenance_message = null
where slug in (
  'pdf-to-word', 'pdf-to-powerpoint', 'pdf-to-excel',
  'word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf',
  'html-to-pdf', 'unlock-pdf', 'protect-pdf'
);
