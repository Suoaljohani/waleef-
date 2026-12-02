import { AdminPage, Panel, fmtDate } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { getDb } from "@/lib/store/db";

export const metadata = { title: "سجل التدقيق" };

export default async function AuditPage() {
  await requireAdmin("audit:read");
  const db = await getDb();
  const rows = await db.query<{ id: string; actor_email: string | null; action: string; target_type: string | null; target_id: string | null; details: unknown; created_at: Date }>(
    `select * from audit_logs order by created_at desc limit 300`,
  );
  return (
    <AdminPage title="سجل التدقيق" intro="سجل غير قابل للتعديل أو الحذف لكل إجراءات المشرفين.">
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-taupe"><tr><th className="py-2 text-start">الوقت</th><th className="text-start">المشرف</th><th className="text-start">الإجراء</th><th className="text-start">الهدف</th><th className="text-start">تفاصيل</th></tr></thead>
            <tbody className="divide-y divide-line/60">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 text-xs whitespace-nowrap">{fmtDate(r.created_at)}</td>
                  <td className="ltr text-start text-xs">{r.actor_email ?? "system"}</td>
                  <td className="ltr text-start font-mono text-xs">{r.action}</td>
                  <td className="ltr text-start text-xs">{r.target_type}{r.target_id ? `:${r.target_id.slice(0, 8)}` : ""}</td>
                  <td className="ltr max-w-xs truncate text-start text-xs text-ink-soft">{JSON.stringify(r.details)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </AdminPage>
  );
}
