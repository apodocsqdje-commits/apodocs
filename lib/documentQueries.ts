import type { DocType } from "@prisma/client";
import type { DocumentCardItem } from "@/components/DocumentCard";
import { pool } from "@/lib/dbPool";
import { isValidEntityId } from "@/lib/validation";

/**
 * High-speed parameterized `pg` read paths using indexed columns directly on `Document`
 * with explicit `SELECT` columns and bounded pagination.
 */

export const PAGE_SIZE = 12;

export type DocumentRow = {
  id: string;
  title: string;
  type: string;
  degreeLevel: string;
  faculty: string | null;
  filiere: string | null;
  semester: number | null;
  module: string | null;
  fileUrl: string;
  fileSizeBytes: number | null;
  status: string;
  authorId: string | null;
  authorName: string | null;
  authorRole: string | null;
  rejectionReason: string | null;
  rejectedBy: string | null;
  likes: number;
  views: number;
  downloads: number;
  createdAt: Date;
  subjectName: string;
  subjectSemester: number;
  departmentName: string;
  facultyName: string;
  facultyAcronym: string;
  totalCount?: number;
};

export interface DocumentAccessRecord {
  id: string;
  status: string;
  authorId: string | null;
  faculty: string | null;
  fileUrl: string;
  fileKey: string | null;
}

export interface DocumentsQueryArgs {
  search: string;
  faculty: string;
  filiereName: string;
  semester: number | null;
  moduleName: string;
  docType: DocType | null;
  skip: number;
}

export interface DocumentsQueryResult {
  totalCount: number;
  documents: DocumentCardItem[];
}

const DOCUMENT_SELECT = `
  d.id,
  d.title,
  d.type::text AS "type",
  d."degreeLevel"::text AS "degreeLevel",
  d.faculty,
  d.filiere,
  d.semester,
  d.module,
  d."fileUrl" AS "fileUrl",
  d."fileSizeBytes" AS "fileSizeBytes",
  d.status::text AS "status",
  d."authorId" AS "authorId",
  COALESCE(u.name, d."authorName") AS "authorName",
  u.role::text AS "authorRole",
  d."rejectionReason" AS "rejectionReason",
  d."rejectedBy" AS "rejectedBy",
  d.likes,
  d.views,
  d.downloads,
  d."createdAt" AS "createdAt",
  COALESCE(d.module, s.name) AS "subjectName",
  COALESCE(d.semester, s.semester) AS "subjectSemester",
  COALESCE(d.filiere, dep.name) AS "departmentName",
  f.name AS "facultyName",
  COALESCE(d.faculty, f.acronym) AS "facultyAcronym"
`;

const DOCUMENT_FROM = `
  FROM "Document" d
  INNER JOIN "Subject" s ON s.id = d."subjectId"
  INNER JOIN "Department" dep ON dep.id = s."departmentId"
  INNER JOIN "Faculty" f ON f.id = dep."facultyId"
  LEFT JOIN "User" u ON u.id = d."authorId"
`;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function mapDocumentRow(row: DocumentRow): DocumentCardItem {
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    fileUrl: row.fileUrl,
    fileSizeBytes: row.fileSizeBytes ?? null,
    status: row.status,
    authorName: row.authorName,
    authorRole: row.authorRole ?? undefined,
    rejectionReason: row.rejectionReason ?? null,
    rejectedBy: row.rejectedBy ?? null,
    likes: row.likes,
    views: row.views,
    downloads: row.downloads,
    createdAt: row.createdAt,
    subject: {
      name: row.subjectName,
      semester: row.subjectSemester,
      department: {
        name: row.departmentName,
        faculty: {
          name: row.facultyName,
          acronym: row.facultyAcronym,
        },
      },
    },
  };
}

function createParamBuilder() {
  const values: unknown[] = [];
  const param = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  return { values, param };
}

export async function queryDocumentsPage(
  args: DocumentsQueryArgs
): Promise<DocumentsQueryResult> {
  const { values, param } = createParamBuilder();
  const conditions: string[] = [
    `d.status = ${param("APPROVED")}::"DocStatus"`,
    `d."degreeLevel" = ${param("LICENCE")}::"DegreeLevel"`,
  ];

  if (args.faculty) {
    conditions.push(`COALESCE(d.faculty, f.acronym) = ${param(args.faculty.toUpperCase())}`);
  }
  if (args.filiereName) {
    conditions.push(`COALESCE(d.filiere, dep.name) = ${param(args.filiereName)}`);
  }
  if (args.semester !== null) {
    conditions.push(`COALESCE(d.semester, s.semester) = ${param(args.semester)}`);
  }
  if (args.moduleName) {
    conditions.push(`COALESCE(d.module, s.name) = ${param(args.moduleName)}`);
  }
  if (args.docType) {
    conditions.push(`d.type = ${param(args.docType)}::"DocType"`);
  }
  if (args.search) {
    const pattern = `%${escapeLike(args.search)}%`;
    const p = param(pattern);
    conditions.push(
      `(d.title ILIKE ${p} ESCAPE '\\' OR COALESCE(d.module, s.name) ILIKE ${p} ESCAPE '\\' OR COALESCE(d.filiere, dep.name) ILIKE ${p} ESCAPE '\\' OR COALESCE(u.name, d."authorName", '') ILIKE ${p} ESCAPE '\\')`
    );
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;
  const safeSkip = Number.isFinite(args.skip) ? Math.max(0, Math.min(args.skip, 100_000)) : 0;
  const limitParam = param(PAGE_SIZE);
  const offsetParam = param(safeSkip);

  const sql = `
    SELECT
      ${DOCUMENT_SELECT},
      COUNT(*) OVER()::int AS "totalCount"
    ${DOCUMENT_FROM}
    ${whereClause}
    ORDER BY d."createdAt" DESC
    LIMIT ${limitParam}
    OFFSET ${offsetParam}
  `;

  try {
    const result = await pool.query<DocumentRow>(sql, values);
    const totalCount = result.rows.length > 0 ? Number(result.rows[0].totalCount ?? 0) : 0;
    return {
      totalCount,
      documents: result.rows.map(mapDocumentRow),
    };
  } catch (error) {
    console.error("[db] queryDocumentsPage failed:", error instanceof Error ? error.message : "unknown");
    return { totalCount: 0, documents: [] };
  }
}

export async function getDocumentAccessRecordRaw(
  id: string
): Promise<DocumentAccessRecord | null> {
  if (!isValidEntityId(id)) return null;
  try {
    const sql = `
      SELECT
        d.id,
        d.status::text AS "status",
        d."authorId" AS "authorId",
        COALESCE(d.faculty, f.acronym) AS "faculty",
        d."fileUrl" AS "fileUrl",
        d."fileKey" AS "fileKey"
      FROM "Document" d
      INNER JOIN "Subject" s ON s.id = d."subjectId"
      INNER JOIN "Department" dep ON dep.id = s."departmentId"
      INNER JOIN "Faculty" f ON f.id = dep."facultyId"
      WHERE d.id = $1
      LIMIT 1
    `;
    const result = await pool.query<DocumentAccessRecord>(sql, [id]);
    return result.rows[0] ?? null;
  } catch (error) {
    console.error("[db] getDocumentAccessRecordRaw failed:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

export async function getDocumentByIdRaw(id: string): Promise<DocumentCardItem | null> {
  if (!isValidEntityId(id)) return null;
  try {
    const sql = `
      SELECT
        ${DOCUMENT_SELECT}
      ${DOCUMENT_FROM}
      WHERE d.id = $1
      LIMIT 1
    `;
    const result = await pool.query<DocumentRow>(sql, [id]);
    if (result.rows.length === 0) return null;
    return mapDocumentRow(result.rows[0]);
  } catch (error) {
    console.error("[db] getDocumentByIdRaw failed:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

export async function getUserSubmissionsRaw(userId: string): Promise<DocumentCardItem[]> {
  if (!isValidEntityId(userId)) return [];
  try {
    const sql = `
      SELECT
        ${DOCUMENT_SELECT}
      ${DOCUMENT_FROM}
      WHERE d."authorId" = $1
      ORDER BY d."createdAt" DESC
      LIMIT 100
    `;
    const result = await pool.query<DocumentRow>(sql, [userId]);
    return result.rows.map(mapDocumentRow);
  } catch (error) {
    console.error("[db] getUserSubmissionsRaw failed:", error instanceof Error ? error.message : "unknown");
    return [];
  }
}
