import Link from "next/link";
import { AdminPage, Panel, StatusBadge, fmtDate } from "@/components/admin/ui";
import { can, requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";
import type { Article } from "@/lib/store/content";

export const metadata = { title: "المقالات" };

export default async function ArticlesPage() {
  const admin = await requireAdmin();
  if (!can(admin.roles, "content:write") && !can(admin.roles, "content:publish")) return null;
  const db = await getDb();
  const articles = await db.query<Article>(
    `select a.*, c.name as category_name from articles a join article_categories c on c.id=a.category_id order by a.updated_at desc`,
  );
  return (
    <AdminPage
      title="المقالات"
      intro="المسار: مسودة ← قيد المراجعة ← معتمد ← منشور. لا يمكن نشر مقالة بدون اعتماد ومصدر رسمي معتمد."
      actions={can(admin.roles, "content:write") ? <Link href="/admin/articles/new" className="rounded-full bg-plum px-5 py-2 text-sm font-semibold text-cream">مقالة جديدة</Link> : undefined}
    >
      <Panel>
        {articles.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-soft">لا توجد مقالات بعد.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-taupe"><tr><th className="py-2 text-start">العنوان</th><th className="text-start">التصنيف</th><th className="text-start">الحالة</th><th className="text-start">آخر تعديل</th></tr></thead>
            <tbody className="divide-y divide-line/60">
              {articles.map((a) => (
                <tr key={a.id}>
                  <td className="py-3"><Link className="font-medium text-plum hover:underline" href={`/admin/articles/${a.id}`}>{a.title}</Link></td>
                  <td>{a.category_name}</td>
                  <td className="space-x-1 space-x-reverse"><StatusBadge status={a.approval_status} />{a.is_published && <StatusBadge status="published" />}</td>
                  <td className="text-xs">{fmtDate(a.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </AdminPage>
  );
}
