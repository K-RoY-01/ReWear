#!/usr/bin/env python3
"""Renders the ReWear SRS to .docx using the Wiegers/IEEE template structure.

Usage: python3 scripts/srs/build.py
Output: docs/srs/ReWear-SRS.docx
"""
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, Cm, RGBColor

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "srs" / "ReWear-SRS.docx"

FOREST = RGBColor(0x2C, 0x55, 0x45)
INK = RGBColor(0x1C, 0x2A, 0x25)
MUTED = RGBColor(0x5A, 0x6A, 0x63)


class SRS:
    def __init__(self):
        self.doc = Document()
        self._setup_styles()
        self._setup_page()

    # ---------------------------------------------------------------- setup
    def _setup_styles(self):
        normal = self.doc.styles["Normal"]
        normal.font.name = "Calibri"
        normal.font.size = Pt(10.5)
        normal.font.color.rgb = INK
        normal.paragraph_format.space_after = Pt(6)
        normal.paragraph_format.line_spacing = 1.12

        for name, size, color, bold in (
            ("Heading 1", 16, FOREST, True),
            ("Heading 2", 13, FOREST, True),
            ("Heading 3", 11.5, INK, True),
            ("Heading 4", 10.5, MUTED, True),
        ):
            style = self.doc.styles[name]
            style.font.name = "Calibri"
            style.font.size = Pt(size)
            style.font.bold = bold
            style.font.color.rgb = color
            style.paragraph_format.space_before = Pt(14 if name == "Heading 1" else 10)
            style.paragraph_format.space_after = Pt(4)
            style.paragraph_format.keep_with_next = True

    def _setup_page(self):
        section = self.doc.sections[0]
        section.page_width = Cm(21.0)
        section.page_height = Cm(29.7)
        section.left_margin = Cm(2.4)
        section.right_margin = Cm(2.2)
        section.top_margin = Cm(2.2)
        section.bottom_margin = Cm(2.0)
        self._add_footer(section)

    def _add_footer(self, section):
        footer = section.footer
        p = footer.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run("ReWear SRS · Version 1.0 · CSE 327 Section 8 · Page ")
        run.font.size = Pt(8)
        run.font.color.rgb = MUTED

        fld = OxmlElement("w:fldSimple")
        fld.set(qn("w:instr"), "PAGE")
        inner = OxmlElement("w:r")
        text = OxmlElement("w:t")
        text.text = "1"
        inner.append(text)
        fld.append(inner)
        p._p.append(fld)

    # -------------------------------------------------------------- writing
    def title(self, text, size=26, bold=True, space_before=0, space_after=8, color=INK):
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(space_before)
        p.paragraph_format.space_after = Pt(space_after)
        run = p.add_run(text)
        run.bold = bold
        run.font.size = Pt(size)
        run.font.color.rgb = color
        return p

    def h1(self, text):
        return self.doc.add_heading(text, level=1)

    def h2(self, text):
        return self.doc.add_heading(text, level=2)

    def h3(self, text):
        return self.doc.add_heading(text, level=3)

    def h4(self, text):
        return self.doc.add_heading(text, level=4)

    def p(self, text, bold_lead=None, size=None, italic=False):
        para = self.doc.add_paragraph()
        if bold_lead:
            lead = para.add_run(bold_lead)
            lead.bold = True
            if size:
                lead.font.size = Pt(size)
        run = para.add_run(text)
        run.italic = italic
        if size:
            run.font.size = Pt(size)
        return para

    def bullets(self, items, style="List Bullet"):
        for item in items:
            para = self.doc.add_paragraph(style=style)
            para.paragraph_format.space_after = Pt(2)
            if isinstance(item, tuple):
                lead, rest = item
                run = para.add_run(lead)
                run.bold = True
                para.add_run(rest)
            else:
                para.add_run(item)

    def numbers(self, items):
        self.bullets(items, style="List Number")

    def req(self, req_id, text, priority="High"):
        """One uniquely-identified functional requirement."""
        para = self.doc.add_paragraph()
        para.paragraph_format.space_after = Pt(2)
        para.paragraph_format.left_indent = Cm(0.6)
        para.paragraph_format.first_line_indent = Cm(-0.6)
        ident = para.add_run(f"{req_id}  ")
        ident.bold = True
        ident.font.size = Pt(9.5)
        ident.font.color.rgb = FOREST
        para.add_run(text).font.size = Pt(9.5)
        tag = para.add_run(f"   [{priority}]")
        tag.font.size = Pt(8)
        tag.font.color.rgb = MUTED
        return para

    def quote(self, text):
        para = self.doc.add_paragraph()
        para.paragraph_format.left_indent = Cm(0.8)
        para.paragraph_format.right_indent = Cm(0.8)
        para.paragraph_format.space_before = Pt(4)
        para.paragraph_format.space_after = Pt(8)
        run = para.add_run(text)
        run.italic = True
        run.font.size = Pt(9.5)
        run.font.color.rgb = MUTED
        pPr = para._p.get_or_add_pPr()
        border = OxmlElement("w:pBdr")
        left = OxmlElement("w:left")
        left.set(qn("w:val"), "single")
        left.set(qn("w:sz"), "12")
        left.set(qn("w:space"), "8")
        left.set(qn("w:color"), "B9C6BF")
        border.append(left)
        pPr.append(border)

    def table(self, headers, rows, widths=None, font_size=8.5, header_fill="EDF2EF"):
        table = self.doc.add_table(rows=1, cols=len(headers))
        table.style = "Table Grid"
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = widths is None

        hdr = table.rows[0].cells
        for i, heading in enumerate(headers):
            hdr[i].text = ""
            para = hdr[i].paragraphs[0]
            para.paragraph_format.space_after = Pt(2)
            run = para.add_run(heading)
            run.bold = True
            run.font.size = Pt(font_size)
            run.font.color.rgb = FOREST
            shade = OxmlElement("w:shd")
            shade.set(qn("w:fill"), header_fill)
            hdr[i]._tc.get_or_add_tcPr().append(shade)

        for row in rows:
            cells = table.add_row().cells
            for i, value in enumerate(row):
                cells[i].text = ""
                para = cells[i].paragraphs[0]
                para.paragraph_format.space_after = Pt(2)
                para.add_run(str(value)).font.size = Pt(font_size)

        if widths:
            for row in table.rows:
                for i, width in enumerate(widths):
                    row.cells[i].width = Cm(width)

        self.doc.add_paragraph().paragraph_format.space_after = Pt(2)
        return table

    def kv_table(self, pairs, font_size=9):
        table = self.doc.add_table(rows=0, cols=2)
        table.style = "Table Grid"
        for key, value in pairs:
            cells = table.add_row().cells
            cells[0].text = ""
            run = cells[0].paragraphs[0].add_run(key)
            run.bold = True
            run.font.size = Pt(font_size)
            cells[0].width = Cm(4.4)
            cells[1].text = ""
            cells[1].paragraphs[0].add_run(value).font.size = Pt(font_size)
            cells[1].width = Cm(12.0)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(2)
        return table

    def pagebreak(self):
        self.doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    def save(self, path=OUT):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.doc.save(path)
        return path


def main():
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from content import build  # noqa: E402

    srs = SRS()
    build(srs)

    props = srs.doc.core_properties
    props.title = "Software Requirements Specification for ReWear"
    props.subject = "ReWear — AI-Assisted Circular Fashion Platform, SRS v1.0"
    props.author = "Kanta Roy (2231209042); Simanta Dev Nath (2233500042)"
    props.category = "CSE 327 — Software Engineering, Section 8, North South University"
    props.comments = ("Prepared by Kanta Roy (2231209042) and Simanta Dev Nath (2233500042), "
                      "North South University. Version 1.0 approved.")
    props.keywords = "SRS; IEEE; Wiegers; ReWear; circular fashion; requirements"

    path = srs.save()
    size_kb = path.stat().st_size / 1024
    print(f"wrote {path} ({size_kb:.0f} KB)")


if __name__ == "__main__":
    main()
