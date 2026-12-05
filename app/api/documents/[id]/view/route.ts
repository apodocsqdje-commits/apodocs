import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/dbPool";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getClientRequestMeta } from "@/lib/securityAudit";
import { isValidEntityId } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const cleanId = id?.trim() || "";
  if (!isValidEntityId(cleanId)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  try {
    const meta = await getClientRequestMeta();
    const rl = await consumeRateLimit({
      scope: "doc-view",
      identifier: `${meta.ipHash}:${cleanId}`,
      maxRequests: 6,
      windowSeconds: 3600,
      auditOnBlock: false,
    });

    if (!rl.allowed) {
      return NextResponse.json({ ok: true, counted: false }, { status: 200 });
    }

    const res = await pool.query<{ views: number }>(
      `UPDATE "Document"
       SET "views" = "views" + 1
       WHERE "id" = $1 AND "status" = 'APPROVED'
       RETURNING "views"`,
      [cleanId]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }

    return NextResponse.json(
      { ok: true, counted: true, views: res.rows[0].views },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
