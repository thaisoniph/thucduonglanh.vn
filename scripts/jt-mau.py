"""Tạo data/jt-mau.xlsx (mẫu "Nhập đơn hàng loạt" của J&T Express) từ file mẫu J&T gốc, bỏ dữ liệu đơn thật.

Cách dùng: python3 scripts/jt-mau.py <file J&T gốc .xlsx> [data/jt-mau.xlsx]
- Giữ nguyên bố cục J&T (trang "Danh sách Lên đơn", tiêu đề dòng 11–13, ô chọn, trang hướng dẫn) để hệ thống J&T đọc được.
- Xoá các dòng đơn từ dòng 14 trở đi + chuỗi chỉ dòng đó dùng, bỏ đường dẫn thư mục trên máy người tạo file.
- CRM (crm/app.js, jtBuild) đọc file này, điền đơn từ dòng 14 rồi cho tải về.
"""
import re
import sys
import zipfile

src = sys.argv[1]
dst = sys.argv[2] if len(sys.argv) > 2 else "data/jt-mau.xlsx"
zin = zipfile.ZipFile(src)
files = {i.filename: zin.read(i.filename) for i in zin.infolist()}
order = [i.filename for i in zin.infolist()]

wb = files["xl/workbook.xml"].decode("utf-8")
sheets = re.findall(r'<sheet name="([^"]+)" sheetId="\d+" r:id="(rId\d+)"', wb)
assert sheets and sheets[0][0] == "Danh sách Lên đơn", sheets
rels = files["xl/_rels/workbook.xml.rels"].decode("utf-8")
target = re.search(r'Id="%s"[^>]*Target="([^"]+)"' % sheets[0][1], rels) or re.search(r'Target="([^"]+)"[^>]*Id="%s"' % sheets[0][1], rels)
sp = "xl/" + target.group(1).lstrip("/").replace("xl/", "")
s = files[sp].decode("utf-8")


def clean_row(m):
    row = m.group(0)
    if int(m.group(1)) < 14:
        return row
    return re.sub(r'<c r="([A-Z]+\d+)"([^>]*?)(?: t="[a-zA-Z]+")?([^>]*?)(?:/>|>[\s\S]*?</c>)', lambda c: '<c r="%s"%s%s/>' % (c.group(1), c.group(2), c.group(3)), row)


used_before = set(int(x) for x in re.findall(r't="s"[^>]*><v>(\d+)</v>', s))
s = re.sub(r'<row r="(\d+)"[^>]*>[\s\S]*?</row>', clean_row, s)
s = re.sub(r'<selection [^>]*/>', '<selection activeCell="B14" sqref="B14"/>', s)
files[sp] = s.encode("utf-8")
wb = re.sub(r'<mc:AlternateContent[^>]*><mc:Choice Requires="x15"><x15ac:absPath[^>]*/></mc:Choice></mc:AlternateContent>', '', wb)
files["xl/workbook.xml"] = wb.encode("utf-8")

# chuỗi dùng chung: bỏ chuỗi chỉ còn dòng đơn đã xoá dùng (nằm cuối danh sách), đếm lại số lần dùng
ss = files["xl/sharedStrings.xml"].decode("utf-8")
items = re.findall(r'<si>[\s\S]*?</si>', ss)
refs = []
for n, b in files.items():
    if n.startswith("xl/worksheets/sheet") and n.endswith(".xml"):
        refs += [int(x) for x in re.findall(r't="s"[^>]*><v>(\d+)</v>', b.decode("utf-8"))]
keep = max(refs) + 1 if refs else 0
assert all(i < keep for i in refs)
head = ss[:ss.index("<si>")]
head = re.sub(r'count="\d+"', 'count="%d"' % len(refs), head)
head = re.sub(r'uniqueCount="\d+"', 'uniqueCount="%d"' % keep, head)
files["xl/sharedStrings.xml"] = (head + "".join(items[:keep]) + "</sst>").encode("utf-8")
files["docProps/core.xml"] = re.sub(rb'<cp:lastModifiedBy>[^<]*</cp:lastModifiedBy>', b'', files["docProps/core.xml"])

with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for n in order:
        z.writestr(n, files[n])
print(dst, "· bỏ", len(items) - keep, "chuỗi đơn mẫu, còn", keep)
