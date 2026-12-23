import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { initialFprMatrix } from '@/lib/demoData';
import {
  DEFAULT_DIGEST_CONFIG,
  DIGEST_CONFIG_ROW_ID,
  DIGEST_LOCK_ROW_ID,
  DigestScheduleConfig,
  isPortalOwner,
  parseEmailListInput,
} from '@/lib/digestConfig';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Initialize Supabase Client on Node.js server (Runs outside corporate firewall on Vercel)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || 'https://nywznyvvqhiiktvoskkv.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_wEYpcobIlO1eWIjA7cRdFQ_SkMrwmpZ';

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
});

// ── CAPA & CLOSURE SERIALIZATION HELPERS ──────────────────────────────────
function packClosureRemark(updates: {
  closureRemark?: string;
  rootCause?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  targetClosureDate?: string;
  closedBy?: string;
  resolvedBy?: string;
  resolvedByDepartment?: string;
  resolvedDate?: string;
  verifiedBy?: string;
  verifiedByDepartment?: string;
  verifiedDate?: string;
  adminVerificationRemarks?: string;
}): string {
  const hasCapa =
    updates.rootCause ||
    updates.correctiveAction ||
    updates.preventiveAction ||
    updates.targetClosureDate ||
    updates.closedBy ||
    updates.resolvedBy ||
    updates.resolvedByDepartment ||
    updates.resolvedDate ||
    updates.verifiedBy ||
    updates.verifiedByDepartment ||
    updates.verifiedDate ||
    updates.adminVerificationRemarks;
  if (!hasCapa) {
    return updates.closureRemark || '';
  }
  const meta = {
    rc: updates.rootCause || '',
    ca: updates.correctiveAction || '',
    pa: updates.preventiveAction || '',
    tcd: updates.targetClosureDate || '',
    cb: updates.closedBy || '',
    rmk: updates.closureRemark || '',
    rb: updates.resolvedBy || '',
    rbd: updates.resolvedByDepartment || '',
    rd: updates.resolvedDate || '',
    vb: updates.verifiedBy || '',
    vbd: updates.verifiedByDepartment || '',
    vd: updates.verifiedDate || '',
    vr: updates.adminVerificationRemarks || '',
  };
  const json = JSON.stringify(meta);
  return `<!--CAPA_DATA:${json}-->\n${updates.closureRemark || ''}`.trim();
}

function unpackClosureRemark(rawRemark: string | null | undefined): {
  closureRemark: string;
  rootCause?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  targetClosureDate?: string;
  closedBy?: string;
  resolvedBy?: string;
  resolvedByDepartment?: string;
  resolvedDate?: string;
  verifiedBy?: string;
  verifiedByDepartment?: string;
  verifiedDate?: string;
  adminVerificationRemarks?: string;
} {
  if (!rawRemark) {
    return { closureRemark: '' };
  }
  if (rawRemark.includes('<!--CAPA_DATA:') && rawRemark.includes('-->')) {
    try {
      const match = rawRemark.match(/<!--CAPA_DATA:(.*?)-->/);
      if (match && match[1]) {
        const meta = JSON.parse(match[1]);
        const cleanRemark = rawRemark.replace(/<!--CAPA_DATA:.*?-->/, '').trim();
        return {
          closureRemark: cleanRemark || meta.rmk || '',
          rootCause: meta.rc || undefined,
          correctiveAction: meta.ca || undefined,
          preventiveAction: meta.pa || undefined,
          targetClosureDate: meta.tcd || undefined,
          closedBy: meta.cb || undefined,
          resolvedBy: meta.rb || undefined,
          resolvedByDepartment: meta.rbd || undefined,
          resolvedDate: meta.rd || undefined,
          verifiedBy: meta.vb || undefined,
          verifiedByDepartment: meta.vbd || undefined,
          verifiedDate: meta.vd || undefined,
          adminVerificationRemarks: meta.vr || undefined,
        };
      }
    } catch (_) {}
  }
  return { closureRemark: rawRemark };
}

// ── PLANT STRUCTURE HELPERS ────────────────────────────────────────────────
async function getPlantStructureFromSupabase(checkpointsData?: any[]) {
  // 1. Try fetching from plant_structure table (JSON storage)
  try {
    const { data: psData, error: psErr } = await supabase.from('plant_structure').select('*').limit(1);
    if (!psErr && psData && psData.length > 0 && psData[0].data) {
      const parsed = typeof psData[0].data === 'string' ? JSON.parse(psData[0].data) : psData[0].data;
      if (parsed && (parsed.sections || parsed.lines)) {
        return parsed;
      }
    }
  } catch (_) {}

  // 2. Try fetching from individual tables (sections, sub_sections, lines, equipment)
  try {
    const [secRes, subRes, lineRes, eqRes] = await Promise.allSettled([
      supabase.from('sections').select('*').eq('active', true),
      supabase.from('sub_sections').select('*').eq('active', true),
      supabase.from('lines').select('*').eq('active', true),
      supabase.from('equipment').select('*').eq('active', true),
    ]);

    const s = secRes.status === 'fulfilled' && secRes.value.data ? secRes.value.data : [];
    const ss = subRes.status === 'fulfilled' && subRes.value.data ? subRes.value.data : [];
    const l = lineRes.status === 'fulfilled' && lineRes.value.data ? lineRes.value.data : [];
    const eq = eqRes.status === 'fulfilled' && eqRes.value.data ? eqRes.value.data : [];

    if (s.length > 0 || l.length > 0) {
      return {
        sections: s.map((x: any) => ({ id: x.id, name: x.name, description: x.description || '', active: x.active !== false })),
        subSections: ss.map((x: any) => ({ id: x.id, name: x.name, sectionId: x.section_id || x.sectionId, description: x.description || '', active: x.active !== false })),
        lines: l.map((x: any) => ({ id: x.id, name: x.name, sectionId: x.section_id || x.sectionId, subSectionId: x.sub_section_id || x.subSectionId, description: x.description || '', active: x.active !== false })),
        equipment: eq.map((x: any) => ({ id: x.id, name: x.name, sectionId: x.section_id || x.sectionId, lineId: x.line_id || x.lineId, active: x.active !== false })),
      };
    }
  } catch (_) {}

  // 3. Fallback: extract distinct hierarchy from checkpoints data
  const ckList = checkpointsData || [];
  if (ckList.length > 0) {
    const secMap = new Map<string, any>();
    const subMap = new Map<string, any>();
    const lineMap = new Map<string, any>();
    const eqMap = new Map<string, any>();

    ckList.forEach((c: any) => {
      const secId = c.section_id || c.sectionId;
      const secName = c.section_name || c.sectionName || secId;
      if (secId && !secMap.has(secId)) {
        secMap.set(secId, { id: secId, name: secName, description: '', active: true });
      }

      const subId = c.sub_section_id || c.subSectionId;
      const subName = c.sub_section_name || c.subSectionName || subId;
      if (subId && secId && !subMap.has(subId)) {
        subMap.set(subId, { id: subId, name: subName, sectionId: secId, description: '', active: true });
      }

      const lId = c.line_id || c.lineId;
      const lName = c.line_name || c.lineName || lId;
      if (lId && secId && lId.toUpperCase() !== 'ALL' && !lineMap.has(lId)) {
        lineMap.set(lId, { id: lId, name: lName, sectionId: secId, subSectionId: subId, description: '', active: true });
      }

      const eqId = c.equipment_id || c.equipmentId;
      const eqName = c.equipment_name || c.equipmentName || eqId;
      if (eqId && secId && !eqMap.has(eqId)) {
        eqMap.set(eqId, { id: eqId, name: eqName, sectionId: secId, lineId: lId, active: true });
      }
    });

    if (secMap.size > 0 || lineMap.size > 0) {
      return {
        sections: Array.from(secMap.values()),
        subSections: Array.from(subMap.values()),
        lines: Array.from(lineMap.values()),
        equipment: Array.from(eqMap.values()),
      };
    }
  }

  return null;
}

// ── ACTION ENRICHMENT WITH AUDIT_RESULTS & AUDITOR EMAIL ────────────────────
async function enrichActionsWithAuditResults(actionsList: any[]): Promise<any[]> {
  if (!actionsList || actionsList.length === 0) return actionsList || [];
  try {
    const uniqueAuditIds = Array.from(
      new Set(actionsList.map((a: any) => a.audit_id).filter(Boolean))
    ) as string[];
    if (uniqueAuditIds.length === 0) return actionsList;

    const allResRows: any[] = [];
    const allAuditRows: any[] = [];
    // Query in chunks of 40 audit_ids so URL length and 1000-row cap never truncate results
    for (let i = 0; i < uniqueAuditIds.length; i += 40) {
      const chunk = uniqueAuditIds.slice(i, i + 40);
      const [resQ, audQ] = await Promise.all([
        supabase
          .from('audit_results')
          .select(
            'audit_id, component_name, checkpoint_text, status, observation_notes, photo_url, standard_parameter, actual_value'
          )
          .in('audit_id', chunk)
          .limit(5000),
        supabase
          .from('audits')
          .select('audit_id, auditor_id, auditor_name')
          .in('audit_id', chunk),
      ]);
      if (resQ.data && resQ.data.length > 0) allResRows.push(...resQ.data);
      if (audQ.data && audQ.data.length > 0) allAuditRows.push(...audQ.data);
    }

    const { data: empRows } = await supabase.from('employees').select('id, name, email');
    const employeesList = empRows || [];
    const norm = (v?: string | null) => (v || '').trim().toLowerCase();

    const auditById = new Map<string, any>();
    allAuditRows.forEach((au: any) => auditById.set(au.audit_id, au));

    const resolveAuditorEmail = (auditorId?: string, auditorName?: string): string | undefined => {
      if (auditorId) {
        const byId = employeesList.find((e: any) => e.id === auditorId && e.email);
        if (byId?.email) return byId.email.trim().toLowerCase();
      }
      const cleanName = norm(auditorName);
      if (cleanName) {
        const exact = employeesList.find((e: any) => norm(e.name) === cleanName && e.email);
        if (exact?.email) return exact.email.trim().toLowerCase();
        const partial = employeesList.find(
          (e: any) => e.email && (norm(e.name).includes(cleanName) || cleanName.includes(norm(e.name)))
        );
        if (partial?.email) return partial.email.trim().toLowerCase();
      }
      return undefined;
    };

    const byAudit = new Map<string, any[]>();
    allResRows.forEach((r: any) => {
      const list = byAudit.get(r.audit_id) || [];
      list.push(r);
      byAudit.set(r.audit_id, list);
    });

    return actionsList.map((act: any) => {
      const audMeta = auditById.get(act.audit_id);
      const resolvedAuditorName = audMeta?.auditor_name || act.auditor_name || undefined;
      const resolvedAuditorEmail =
        act.auditor_email ||
        resolveAuditorEmail(audMeta?.auditor_id, resolvedAuditorName) ||
        undefined;

      const candidates = byAudit.get(act.audit_id) || [];
      let best: any = null;
      let bestScore = -1;

      if (candidates.length > 0) {
        const aCp = norm(act.checkpoint_text);
        const aComp = norm(act.component_name);
        const aObs = norm(act.observation);

        for (const r of candidates) {
          const rCp = norm(r.checkpoint_text);
          const rComp = norm(r.component_name);
          const rObs = norm(r.observation_notes);
          const cpMatched = Boolean(aCp && rCp && aCp === rCp);
          const compMatched = Boolean(aComp && rComp && aComp === rComp);

          if (!cpMatched) continue;

          let score = 4; // checkpoint text match
          if (compMatched) score += 8;
          if (aObs && rObs && (aObs === rObs || aObs.includes(rObs) || rObs.includes(aObs))) score += 6;
          if (r.status === 'NG') score += 2;
          if (r.photo_url) score += 3;

          if (score > bestScore) {
            bestScore = score;
            best = r;
          }
        }
      }

      return {
        ...act,
        auditor_name: resolvedAuditorName,
        auditor_email: resolvedAuditorEmail,
        photo_url: act.photo_url || best?.photo_url || null,
        standard_parameter: act.standard_parameter || best?.standard_parameter || undefined,
        actual_value: act.actual_value || best?.actual_value || undefined,
      };
    });
  } catch (err) {
    console.warn('[enrichActionsWithAuditResults notice]:', err);
    return actionsList;
  }
}

const CHECKPOINT_DEPTS_ROW_ID = '__SYS_CHECKPOINT_DEPTS__';

async function loadCheckpointDeptMap(): Promise<Record<string, string>> {
  try {
    const { data } = await supabase
      .from('sections')
      .select('description')
      .eq('id', CHECKPOINT_DEPTS_ROW_ID)
      .maybeSingle();
    if (data?.description) {
      const parsed = JSON.parse(data.description);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (_) {}
  return {};
}

async function mergeCheckpointDepartments(checkpoints: any[]): Promise<any[]> {
  if (!checkpoints || checkpoints.length === 0) return checkpoints || [];
  const deptMap = await loadCheckpointDeptMap();
  return checkpoints.map((ck: any) => ({
    ...ck,
    department: ck.department || deptMap[ck.id] || undefined,
  }));
}

async function saveCheckpointDepartments(
  checkpoints: { id: string; department?: string }[],
  mergeExisting = false
): Promise<void> {
  try {
    const deptMap: Record<string, string> = mergeExisting ? await loadCheckpointDeptMap() : {};
    checkpoints.forEach((c) => {
      if (!c?.id) return;
      const d = (c.department || '').trim();
      if (d) deptMap[c.id] = d;
      else if (mergeExisting) delete deptMap[c.id];
    });
    await supabase.from('sections').upsert({
      id: CHECKPOINT_DEPTS_ROW_ID,
      name: 'Checkpoint Departments Map',
      description: JSON.stringify(deptMap),
      active: false,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('[saveCheckpointDepartments notice]:', err);
  }
}

// ── GET HANDLER (Queries) ───────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action');

    // 1. PING / TEST
    if (action === 'ping') {
      const { data, error } = await supabase.from('employees').select('id').limit(1);
      if (error) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
      }
      return NextResponse.json({ success: true, message: 'Connected to Supabase via Server Proxy ✓' });
    }

    // 2. FULL SYNC (Checkpoints, Employees, FPR Matrix, Audits, Results, Actions, Plant Structure)
    if (action === 'syncAll') {
      const [ckRes, empRes, fprRes, audRes, resRes, actRes] = await Promise.allSettled([
        supabase.from('checkpoints').select('*').eq('active', true).order('sr_no', { ascending: true }),
        supabase.from('employees').select('*').order('created_at', { ascending: false }),
        supabase.from('fpr_matrix').select('*').eq('active', true),
        supabase.from('audits').select('*').order('date', { ascending: false }),
        supabase.from('audit_results').select('*').order('timestamp', { ascending: false }).limit(2000),
        supabase.from('action_items').select('*').order('created_at', { ascending: false }),
      ]);

      const rawCheckpoints = ckRes.status === 'fulfilled' && ckRes.value.data ? ckRes.value.data : [];
      const checkpoints = await mergeCheckpointDepartments(rawCheckpoints);
      const employees = empRes.status === 'fulfilled' && empRes.value.data ? empRes.value.data : [];
      const fprMatrix = fprRes.status === 'fulfilled' && fprRes.value.data ? fprRes.value.data : [];
      const audits = audRes.status === 'fulfilled' && audRes.value.data ? audRes.value.data : [];
      const auditResults = resRes.status === 'fulfilled' && resRes.value.data ? resRes.value.data : [];
      const rawActions = actRes.status === 'fulfilled' && actRes.value.data ? actRes.value.data : [];
      const actions = await enrichActionsWithAuditResults(rawActions);

      const plantStructure = await getPlantStructureFromSupabase(checkpoints);

      return NextResponse.json({
        success: true,
        data: {
          checkpoints,
          employees,
          fprMatrix,
          audits,
          auditResults,
          actions,
          plantStructure,
        },
      });
    }

    // 2.5 FETCH PLANT STRUCTURE
    if (action === 'fetchPlantStructure') {
      const { data: ckData } = await supabase.from('checkpoints').select('*').eq('active', true);
      const plantStructure = await getPlantStructureFromSupabase(ckData || []);
      return NextResponse.json({ success: true, data: plantStructure });
    }

    // 3. FETCH CHECKPOINTS
    if (action === 'fetchCheckpoints') {
      const { data, error } = await supabase
        .from('checkpoints')
        .select('*')
        .eq('active', true)
        .order('sr_no', { ascending: true });
      if (error) throw error;
      const enrichedCheckpoints = await mergeCheckpointDepartments(data || []);
      return NextResponse.json({ success: true, data: enrichedCheckpoints });
    }

    // 4. FETCH EMPLOYEES
    if (action === 'fetchEmployees') {
      const { data, error } = await supabase
        .from('employees')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return NextResponse.json({ success: true, data });
    }

    // 5. FETCH FPR MATRIX
    if (action === 'fetchFprMatrix') {
      try {
        const { data, error } = await supabase
          .from('fpr_matrix')
          .select('*')
          .eq('active', true);
        if (!error && data && data.length > 0) {
          return NextResponse.json({ success: true, data });
        }
      } catch (e) {}

      // Fallback from JSON backup in plant_structure
      try {
        const { data } = await supabase
          .from('plant_structure')
          .select('data')
          .eq('id', 'fpr_matrix_backup')
          .maybeSingle();
        if (data?.data && Array.isArray(data.data) && data.data.length > 0) {
          const mapped = data.data.map((f: any) => ({
            id: f.id,
            department: f.department,
            section_id: f.sectionId || f.section_id,
            line_id: f.lineId || f.line_id,
            fpr_name: f.fprName || f.fpr_name,
            fpr_email: f.fprEmail || f.fpr_email,
            hod_name: f.hodName || f.hod_name,
            hod_email: f.hodEmail || f.hod_email,
            active: f.active !== false,
            updated_at: f.updatedAt || f.updated_at,
          }));
          return NextResponse.json({ success: true, data: mapped });
        }
      } catch (e) {}

      const fallbackRows = initialFprMatrix.map((f) => ({
        id: f.id,
        department: f.department,
        section_id: f.sectionId,
        line_id: f.lineId,
        fpr_name: f.fprName,
        fpr_email: f.fprEmail,
        hod_name: f.hodName,
        hod_email: f.hodEmail,
        active: f.active !== false,
      }));
      return NextResponse.json({ success: true, data: fallbackRows });
    }

    // 6. FETCH AUDITS (Paginated past PostgREST 1000-row default limit)
    if (action === 'fetchAudits') {
      const allAudits: any[] = [];
      for (let from = 0; from < 10000; from += 1000) {
        const { data, error } = await supabase
          .from('audits')
          .select('*')
          .order('date', { ascending: false })
          .range(from, from + 999);
        if (error) throw error;
        if (data && data.length > 0) allAudits.push(...data);
        if (!data || data.length < 1000) break;
      }
      return NextResponse.json({ success: true, data: allAudits });
    }

    // 7. FETCH AUDIT RESULTS (Paginated past PostgREST 1000-row default limit)
    if (action === 'fetchAuditResults') {
      const auditId = searchParams.get('auditId');
      const allResults: any[] = [];
      for (let from = 0; from < 20000; from += 1000) {
        let query = supabase
          .from('audit_results')
          .select('*')
          .order('timestamp', { ascending: false })
          .range(from, from + 999);
        if (auditId) query = query.eq('audit_id', auditId);
        const { data, error } = await query;
        if (error) throw error;
        if (data && data.length > 0) allResults.push(...data);
        if (!data || data.length < 1000) break;
      }
      return NextResponse.json({ success: true, data: allResults });
    }

    // 8. FETCH ACTIONS
    if (action === 'fetchActions') {
      const { data, error } = await supabase
        .from('action_items')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      const enriched = await enrichActionsWithAuditResults(data || []);
      return NextResponse.json({ success: true, data: enriched });
    }

    // 8.5 FETCH DATABASE & IMAGE STORAGE USAGE STATUS (ADMIN ONLY)
    if (action === 'fetchDbStatus') {
      const tableNames = [
        'audits',
        'audit_results',
        'action_items',
        'checkpoints',
        'employees',
        'fpr_matrix',
        'sections',
        'sub_sections',
        'lines',
        'equipment',
        'plant_structure',
      ];

      const tableStats = await Promise.all(
        tableNames.map(async (tableName) => {
          try {
            const { count } = await supabase
              .from(tableName)
              .select('*', { count: 'exact', head: true });
            // Fetch sample/rows to estimate real serialized payload bytes cleanly
            const { data } = await supabase.from(tableName).select('*').limit(1500);
            const sampleRows = data || [];
            const rowCount = count ?? sampleRows.length;
            let estimatedBytes = 0;
            if (sampleRows.length > 0) {
              const rawBytes = Buffer.byteLength(JSON.stringify(sampleRows), 'utf8');
              const avgRowBytes = rawBytes / sampleRows.length;
              // Apply ~1.5x Postgres tuple header, index & TOAST overhead factor
              estimatedBytes = Math.round(avgRowBytes * rowCount * 1.5);
            }
            return {
              table: tableName,
              rows: rowCount,
              estimatedBytes,
            };
          } catch {
            return { table: tableName, rows: 0, estimatedBytes: 0 };
          }
        })
      );

      const totalRows = tableStats.reduce((sum, t) => sum + t.rows, 0);
      // Add ~10 MB base PostgreSQL system catalog/extensions overhead for realistic total DB footprint
      const dbDataBytes = tableStats.reduce((sum, t) => sum + t.estimatedBytes, 0);
      const dbQuotaMb = 500; // Supabase Free Plan PostgreSQL quota
      const dbUsedMb = Number(((dbDataBytes / (1024 * 1024)) + 10).toFixed(2));
      const dbRemainingMb = Number(Math.max(0, dbQuotaMb - dbUsedMb).toFixed(2));
      const dbPercentUsed = Number(Math.min(100, (dbUsedMb / dbQuotaMb) * 100).toFixed(2));

      // Storage Bucket: audit-photos exact size across folders
      const listFolderStats = async (folder: string) => {
        let offset = 0;
        let files = 0;
        let bytes = 0;
        while (offset < 10000) {
          const { data, error } = await supabase.storage
            .from('audit-photos')
            .list(folder, { limit: 1000, offset });
          if (error || !data || data.length === 0) break;
          for (const item of data) {
            if (item.id && item.metadata && typeof item.metadata.size === 'number') {
              files += 1;
              bytes += item.metadata.size;
            }
          }
          if (data.length < 1000) break;
          offset += 1000;
        }
        return { folder: folder || 'root', files, bytes };
      };

      const [auditsFolder, draftsFolder, rootFolder] = await Promise.all([
        listFolderStats('audits'),
        listFolderStats('drafts'),
        listFolderStats(''),
      ]);

      const storageUsedBytes = auditsFolder.bytes + draftsFolder.bytes + rootFolder.bytes;
      const storageTotalFiles = auditsFolder.files + draftsFolder.files + rootFolder.files;
      const storageQuotaMb = 1024; // Supabase Free Plan 1 GB File Storage quota
      const storageUsedMb = Number((storageUsedBytes / (1024 * 1024)).toFixed(2));
      const storageRemainingMb = Number(Math.max(0, storageQuotaMb - storageUsedMb).toFixed(2));
      const storagePercentUsed = Number(Math.min(100, (storageUsedMb / storageQuotaMb) * 100).toFixed(2));

      return NextResponse.json({
        success: true,
        checkedAt: new Date().toISOString(),
        database: {
          quotaMb: dbQuotaMb,
          dataBytes: dbDataBytes,
          usedMb: dbUsedMb,
          remainingMb: dbRemainingMb,
          percentUsed: dbPercentUsed,
          totalRows,
          tables: tableStats.sort((a, b) => b.estimatedBytes - a.estimatedBytes),
        },
        storage: {
          bucket: 'audit-photos',
          quotaMb: storageQuotaMb,
          usedBytes: storageUsedBytes,
          usedMb: storageUsedMb,
          remainingMb: storageRemainingMb,
          percentUsed: storagePercentUsed,
          totalFiles: storageTotalFiles,
          folders: [
            { label: 'Audit & Closure Photos (audits/)', files: auditsFolder.files, bytes: auditsFolder.bytes },
            { label: 'Saved Draft Photos (drafts/)', files: draftsFolder.files, bytes: draftsFolder.bytes },
            ...(rootFolder.files > 0
              ? [{ label: 'Other Root Files', files: rootFolder.files, bytes: rootFolder.bytes }]
              : []),
          ],
        },
      });
    }

    // 9. FETCH DIGEST SCHEDULE & ESCALATION CONFIG
    if (action === 'fetchDigestConfig') {
      const [cfgRes, lockRes] = await Promise.all([
        supabase.from('sections').select('description, updated_at').eq('id', DIGEST_CONFIG_ROW_ID).maybeSingle(),
        supabase.from('sections').select('description, updated_at').eq('id', DIGEST_LOCK_ROW_ID).maybeSingle(),
      ]);

      let config: DigestScheduleConfig = { ...DEFAULT_DIGEST_CONFIG };
      if (cfgRes.data?.description) {
        try {
          const parsed = JSON.parse(cfgRes.data.description);
          config = { ...DEFAULT_DIGEST_CONFIG, ...parsed };
        } catch (_) {}
      }

      let lock: any = {};
      if (lockRes.data?.description) {
        try {
          lock = JSON.parse(lockRes.data.description);
        } catch (_) {}
      }

      return NextResponse.json({ success: true, config, lock });
    }

    // 10. FETCH CLOUD SAVED DRAFTS
    if (action === 'fetchDrafts') {
      const { data, error } = await supabase
        .from('sections')
        .select('id, name, description, updated_at')
        .like('id', '__SYS_DRAFT__%')
        .eq('active', false)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      const drafts = (data || [])
        .map((row: any) => {
          try {
            return JSON.parse(row.description);
          } catch {
            return null;
          }
        })
        .filter((d: any) => d && d.header && d.header.auditId);

      return NextResponse.json({ success: true, data: drafts });
    }

    return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    console.error('[API /api/db GET Error]:', err);
    return NextResponse.json({ success: false, message: err?.message || 'Server error' }, { status: 500 });
  }
}

// ── POST HANDLER (Mutations & Submissions) ──────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body;

    // 1. SUBMIT AUDIT & UPLOAD PHOTOS
    if (action === 'SUBMIT_AUDIT') {
      const { header, results, actions } = payload;

      // Upload base64 photos to Supabase Storage on the server
      const resultsWithUploadedPhotos = await Promise.all(
        (results || []).map(async (r: any) => {
          if (r.photoUrl && r.photoUrl.startsWith('data:image')) {
            try {
              const parts = r.photoUrl.split(';base64,');
              const contentType = parts[0].split(':')[1] || 'image/jpeg';
              const buffer = Buffer.from(parts[1], 'base64');
              const fileName = `${header.auditId.replace(/[^a-zA-Z0-9_-]/g, '_')}_sr${r.srNo}_${Date.now()}.jpg`;
              const filePath = `audits/${fileName}`;

              const { error: uploadErr } = await supabase.storage
                .from('audit-photos')
                .upload(filePath, buffer, {
                  contentType,
                  upsert: true,
                });

              if (!uploadErr) {
                const { data: urlData } = supabase.storage
                  .from('audit-photos')
                  .getPublicUrl(filePath);
                if (urlData?.publicUrl) {
                  return { ...r, photoUrl: urlData.publicUrl };
                }
              }
            } catch (pErr) {
              console.warn('[Server Photo Upload Error]:', pErr);
            }
          }
          return r;
        })
      );

      // Insert Audit Header
      const { error: headerError } = await supabase.from('audits').upsert({
        audit_id: header.auditId,
        date: header.date,
        time: header.time,
        section_id: header.sectionId,
        section_name: header.sectionName,
        sub_section_id: header.subSectionId,
        sub_section_name: header.subSectionName,
        line_id: header.lineId,
        line_name: header.lineName,
        equipment_id: header.equipmentId,
        equipment_name: header.equipmentName,
        auditor_id: header.auditorId,
        auditor_name: header.auditorName,
        total_checkpoints: header.totalCheckpoints,
        ok_count: header.okCount,
        ng_count: header.ngCount,
        obs_count: header.obsCount,
        na_count: header.naCount,
        compliance_percent: header.compliancePercent,
        overall_status: header.overallStatus,
        sync_status: 'SYNCED',
        is_draft: header.isDraft || false,
        updated_at: new Date().toISOString(),
      });

      if (headerError) {
        console.error('[Supabase Audit Header Error]:', headerError);
        throw new Error(headerError.message);
      }

      // Insert Audit Results
      if (resultsWithUploadedPhotos.length > 0) {
        const rows = resultsWithUploadedPhotos.map((r: any) => ({
          id: r.id,
          audit_id: header.auditId,
          checkpoint_id: r.checkpointId,
          sr_no: r.srNo,
          section_name: r.sectionName,
          sub_section_name: r.subSectionName,
          line_name: r.lineName,
          equipment_name: r.equipmentName,
          component_name: r.componentName,
          function_of_component: r.functionOfComponent,
          what_impact_if_this_part_gets_fail: r.whatImpactIfThisPartGetsFail,
          function_of_part: r.functionOfPart,
          part_failure_type: r.partFailureType,
          impact_of_failure: r.impactOfFailure,
          checkpoint_text: r.checkpointText,
          standard_parameter: r.standardParameter,
          actual_value: r.actualValue,
          status: r.status,
          observation_notes: r.observationNotes,
          recommended_action: r.recommendedAction,
          photo_url: r.photoUrl,
          is_critical: r.isCritical,
          auditor: r.auditor,
          timestamp: r.timestamp || new Date().toISOString(),
        }));

        const { error: resultsError } = await supabase.from('audit_results').upsert(rows);
        if (resultsError) {
          console.error('[Supabase Audit Results Error]:', resultsError);
        }
      }

      // Insert Action Items
      if (actions && actions.length > 0) {
        const actionRows = actions.map((a: any) => ({
          action_id: a.actionId,
          audit_id: header.auditId,
          section_id: a.sectionId || '',
          section_name: a.sectionName || '',
          sub_section_id: a.subSectionId || '',
          sub_section_name: a.subSectionName || '',
          line_id: a.lineId || '',
          line_name: a.lineName || '',
          equipment_id: a.equipmentId || '',
          equipment_name: a.equipmentName || '',
          component_name: a.componentName || '',
          checkpoint_text: a.checkpointText || '',
          observation: a.observation || '',
          recommended_action: a.recommendedAction || '',
          responsible_person: a.responsiblePerson || '',
          responsible_department: a.responsibleDepartment || '',
          assigned_email: a.assignedEmail || '',
          cc_person: a.ccPerson || '',
          cc_email: a.ccEmail || '',
          target_date: a.targetDate || null,
          priority: a.priority || 'High',
          status: a.status || 'Open',
          created_at: a.createdAt || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));

        const { error: actionsError } = await supabase.from('action_items').upsert(actionRows);
        if (actionsError) {
          console.error('[Supabase Action Items Error]:', actionsError);
          throw new Error(`Failed to save action items: ${actionsError.message}`);
        }
      }

      const uploadedPhotoMap: Record<string, string> = {};
      resultsWithUploadedPhotos.forEach((r: any) => {
        if (r.photoUrl && typeof r.photoUrl === 'string' && r.photoUrl.startsWith('http')) {
          if (r.id) uploadedPhotoMap[r.id] = r.photoUrl;
          if (r.checkpointId) uploadedPhotoMap[`ck:${r.checkpointId}`] = r.photoUrl;
          if (r.checkpointText) uploadedPhotoMap[`txt:${r.checkpointText.trim().toLowerCase()}`] = r.photoUrl;
        }
      });

      return NextResponse.json({
        success: true,
        message: '✅ Audit & Photos Saved via Vercel Server Proxy!',
        uploadedPhotoMap,
      });
    }

    // 2. SAVE CHECKPOINTS
    if (action === 'SAVE_CHECKPOINTS') {
      const checkpoints = payload;
      const rows = checkpoints.map((c: any) => ({
        id: c.id,
        sr_no: c.srNo,
        section_id: c.sectionId,
        section_name: c.sectionName,
        sub_section_id: c.subSectionId,
        sub_section_name: c.subSectionName,
        line_id: c.lineId,
        line_name: c.lineName,
        equipment_id: c.equipmentId,
        equipment_name: c.equipmentName,
        component_id: c.componentId,
        component_name: c.componentName,
        component_reference_photo_url: c.componentReferencePhotoUrl,
        function_of_component: c.functionOfComponent,
        what_impact_if_this_part_gets_fail: c.whatImpactIfThisPartGetsFail,
        function_of_part: c.functionOfPart,
        part_failure_type: c.partFailureType,
        impact_of_failure: c.impactOfFailure,
        recommended_action: c.recommendedAction,
        checkpoint_text: c.checkpointText,
        standard_parameter: c.standardParameter,
        parameter_type: c.parameterType,
        minimum: c.minimum,
        maximum: c.maximum,
        unit: c.unit,
        applicable_lines: c.applicableLines,
        criticality: c.criticality,
        is_critical: c.isCritical || c.criticality === 'Critical',
        active: c.active !== false,
        updated_at: new Date().toISOString(),
      }));

      const { error } = await supabase.from('checkpoints').upsert(rows);
      if (error) throw error;
      await saveCheckpointDepartments(checkpoints, false);
      return NextResponse.json({ success: true, count: rows.length });
    }

    // 2B. UPDATE SINGLE CHECKPOINT
    if (action === 'UPDATE_CHECKPOINT') {
      const c = payload;
      const row = {
        id: c.id,
        sr_no: c.srNo,
        section_id: c.sectionId,
        section_name: c.sectionName,
        sub_section_id: c.subSectionId,
        sub_section_name: c.subSectionName,
        line_id: c.lineId,
        line_name: c.lineName,
        equipment_id: c.equipmentId,
        equipment_name: c.equipmentName,
        component_id: c.componentId,
        component_name: c.componentName,
        component_reference_photo_url: c.componentReferencePhotoUrl,
        function_of_component: c.functionOfComponent,
        what_impact_if_this_part_gets_fail: c.whatImpactIfThisPartGetsFail,
        function_of_part: c.functionOfPart,
        part_failure_type: c.partFailureType,
        impact_of_failure: c.impactOfFailure,
        recommended_action: c.recommendedAction,
        checkpoint_text: c.checkpointText,
        standard_parameter: c.standardParameter,
        parameter_type: c.parameterType,
        minimum: c.minimum,
        maximum: c.maximum,
        unit: c.unit,
        applicable_lines: c.applicableLines,
        criticality: c.criticality,
        is_critical: c.isCritical || c.criticality === 'Critical',
        active: c.active !== false,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase.from('checkpoints').upsert(row);
      if (error) throw error;
      await saveCheckpointDepartments([{ id: c.id, department: c.department }], true);
      return NextResponse.json({ success: true, message: 'Checkpoint updated in Supabase' });
    }

    // 2C. DELETE SINGLE CHECKPOINT
    if (action === 'DELETE_CHECKPOINT') {
      const { id } = payload;
      if (id) {
        const { error } = await supabase.from('checkpoints').delete().eq('id', id);
        if (error) throw error;
      }
      return NextResponse.json({ success: true, message: 'Checkpoint permanently deleted from Supabase' });
    }

    // 2D. BATCH DELETE CHECKPOINTS
    if (action === 'BATCH_DELETE_CHECKPOINTS') {
      const { ids } = payload;
      if (ids && Array.isArray(ids) && ids.length > 0) {
        const { error } = await supabase.from('checkpoints').delete().in('id', ids);
        if (error) throw error;
      }
      return NextResponse.json({ success: true, message: `${ids?.length || 0} checkpoints permanently deleted from Supabase` });
    }

    // 3. SAVE FPR MATRIX
    if (action === 'SAVE_FPR_MATRIX') {
      const matrix = payload;
      const rows = matrix.map((f: any) => ({
        id: f.id,
        department: f.department,
        section_id: f.sectionId,
        line_id: f.lineId,
        fpr_name: f.fprName,
        fpr_email: f.fprEmail,
        hod_name: f.hodName,
        hod_email: f.hodEmail,
        active: f.active !== false,
        updated_at: new Date().toISOString(),
      }));

      try {
        const incomingIds = rows.map((r: any) => r.id);
        const { data: allCurrent } = await supabase.from('fpr_matrix').select('id');
        if (allCurrent && allCurrent.length > 0) {
          const toDelete = allCurrent.filter((c: any) => !incomingIds.includes(c.id)).map((c: any) => c.id);
          if (toDelete.length > 0) {
            await supabase.from('fpr_matrix').delete().in('id', toDelete);
          }
        }
        if (rows.length > 0) {
          await supabase.from('fpr_matrix').upsert(rows);
        }
      } catch (err) {
        console.warn('[Supabase fpr_matrix table save notice]:', err);
      }

      // JSON backup in plant_structure
      try {
        await supabase.from('plant_structure').upsert({
          id: 'fpr_matrix_backup',
          data: matrix,
          updated_at: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('[Supabase fpr_matrix backup notice]:', err);
      }

      return NextResponse.json({ success: true, count: rows.length });
    }

    // 3.5 DELETE FPR
    if (action === 'DELETE_FPR') {
      const { id } = payload;
      if (id) {
        const { error } = await supabase.from('fpr_matrix').delete().eq('id', id);
        if (error) {
          console.error('[Supabase DELETE_FPR error]:', error);
          throw error;
        }
        try {
          const { data } = await supabase.from('fpr_matrix').select('*');
          await supabase.from('plant_structure').upsert({
            id: 'fpr_matrix_backup',
            data: data || [],
            updated_at: new Date().toISOString(),
          });
        } catch (_) {}
      }
      return NextResponse.json({ success: true, message: 'FPR deleted' });
    }

    // 4. SAVE EMPLOYEES
    if (action === 'SAVE_EMPLOYEES') {
      const employees = payload;
      const rows = employees.map((e: any) => {
        const row: any = {
          id: e.id,
          name: e.name,
          email: e.email,
          department: e.department,
          role: e.role,
          status: e.status || 'Approved',
          email_participation: e.emailParticipation || 'NONE',
          section_scope: e.sectionScope || 'ALL',
          trigger_on: e.triggerOn || 'ANY_NG',
          active: e.active !== false,
          updated_at: new Date().toISOString(),
        };
        if (e.password) row.password = e.password;
        if (e.requestedAt) row.requested_at = e.requestedAt;
        if (e.approvedAt) row.approved_at = e.approvedAt;
        if (e.approvedBy) row.approved_by = e.approvedBy;
        return row;
      });

      const { error } = await supabase.from('employees').upsert(rows, { onConflict: 'email' });
      if (error) {
        console.error('[Supabase SAVE_EMPLOYEES error]:', error);
        throw error;
      }
      return NextResponse.json({ success: true, count: rows.length });
    }

    // 4.5 DELETE EMPLOYEE
    if (action === 'DELETE_EMPLOYEE') {
      const { id } = payload;
      if (id) {
        const { error } = await supabase.from('employees').delete().eq('id', id);
        if (error) {
          console.error('[Supabase DELETE_EMPLOYEE error]:', error);
          throw error;
        }
      }
      return NextResponse.json({ success: true, message: 'Employee deleted' });
    }

    // 5. UPDATE ACTION ITEM
    if (action === 'UPDATE_ACTION') {
      const { actionId, updates, fullAction } = payload;

      let finalPhotoUrl = updates.closurePhotoUrl;
      if (finalPhotoUrl && finalPhotoUrl.startsWith('data:image')) {
        try {
          const parts = finalPhotoUrl.split(';base64,');
          const contentType = parts[0].split(':')[1] || 'image/jpeg';
          const buffer = Buffer.from(parts[1], 'base64');
          const fileName = `closure_${actionId.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.jpg`;
          const filePath = `audits/${fileName}`;

          const { error: uploadErr } = await supabase.storage
            .from('audit-photos')
            .upload(filePath, buffer, {
              contentType,
              upsert: true,
            });

          if (!uploadErr) {
            const { data: urlData } = supabase.storage
              .from('audit-photos')
              .getPublicUrl(filePath);
            if (urlData?.publicUrl) {
              finalPhotoUrl = urlData.publicUrl;
            }
          }
        } catch (pErr) {
          console.warn('[Server Closure Photo Upload Error]:', pErr);
        }
      }

      // 1. Fetch existing action row from Supabase to merge fields seamlessly
      const { data: existingRows } = await supabase
        .from('action_items')
        .select('*')
        .eq('action_id', actionId)
        .limit(1);

      const existing = existingRows && existingRows.length > 0 ? existingRows[0] : null;
      const existingCapa: any = existing ? unpackClosureRemark(existing.closure_remark) : {};

      const mergedUpdates = {
        closureRemark: updates.closureRemark !== undefined ? updates.closureRemark : (existingCapa.closureRemark || fullAction?.closureRemark || ''),
        rootCause: updates.rootCause !== undefined ? updates.rootCause : (existingCapa.rootCause || fullAction?.rootCause || ''),
        correctiveAction: updates.correctiveAction !== undefined ? updates.correctiveAction : (existingCapa.correctiveAction || fullAction?.correctiveAction || ''),
        preventiveAction: updates.preventiveAction !== undefined ? updates.preventiveAction : (existingCapa.preventiveAction || fullAction?.preventiveAction || ''),
        targetClosureDate: updates.targetClosureDate !== undefined ? updates.targetClosureDate : (existingCapa.targetClosureDate || fullAction?.targetClosureDate || ''),
        closedBy: updates.closedBy !== undefined ? updates.closedBy : (existingCapa.closedBy || fullAction?.closedBy || ''),
        resolvedBy: updates.resolvedBy !== undefined ? updates.resolvedBy : (existingCapa.resolvedBy || fullAction?.resolvedBy || ''),
        resolvedByDepartment: updates.resolvedByDepartment !== undefined ? updates.resolvedByDepartment : (existingCapa.resolvedByDepartment || fullAction?.resolvedByDepartment || ''),
        resolvedDate: updates.resolvedDate !== undefined ? updates.resolvedDate : (existingCapa.resolvedDate || fullAction?.resolvedDate || ''),
        verifiedBy: updates.verifiedBy !== undefined ? updates.verifiedBy : (existingCapa.verifiedBy || fullAction?.verifiedBy || ''),
        verifiedByDepartment: updates.verifiedByDepartment !== undefined ? updates.verifiedByDepartment : (existingCapa.verifiedByDepartment || fullAction?.verifiedByDepartment || ''),
        verifiedDate: updates.verifiedDate !== undefined ? updates.verifiedDate : (existingCapa.verifiedDate || fullAction?.verifiedDate || ''),
        adminVerificationRemarks: updates.adminVerificationRemarks !== undefined ? updates.adminVerificationRemarks : (existingCapa.adminVerificationRemarks || fullAction?.adminVerificationRemarks || ''),
      };

      const packedRemark = packClosureRemark(mergedUpdates);

      if (existing) {
        // Row exists in Supabase: Update it!
        const updateData: any = {
          updated_at: new Date().toISOString(),
          closure_remark: packedRemark,
        };
        if (updates.status) updateData.status = updates.status;
        if (updates.responsibleDepartment !== undefined) {
          updateData.responsible_department = updates.responsibleDepartment;
        }
        if (updates.responsiblePerson !== undefined) {
          updateData.responsible_person = updates.responsiblePerson;
        }
        if (updates.assignedEmail !== undefined) {
          updateData.assigned_email = updates.assignedEmail;
        }
        if (updates.ccPerson !== undefined) {
          updateData.cc_person = updates.ccPerson;
        }
        if (updates.ccEmail !== undefined) {
          updateData.cc_email = updates.ccEmail;
        }
        if (finalPhotoUrl !== undefined) {
          updateData.closure_photo_url = finalPhotoUrl;
        }
        if (updates.status === 'Closed') {
          updateData.closed_date = updates.closedDate || existing.closed_date || new Date().toISOString().substring(0, 10);
        } else if (updates.status === 'Open' || updates.status === 'In Progress' || updates.status === 'Pending Verification') {
          updateData.closed_date = null;
        }

        const { error } = await supabase
          .from('action_items')
          .update(updateData)
          .eq('action_id', actionId);

        if (error) {
          console.error('[Supabase UPDATE_ACTION Error]:', error);
          throw error;
        }
      } else {
        // Row does not exist in Supabase yet (e.g. from local migration or demo): Upsert full record!
        const base = fullAction || {};
        const newRow: any = {
          action_id: actionId,
          audit_id: base.auditId || 'AUD-MANUAL',
          section_id: base.sectionId || '',
          section_name: base.sectionName || '',
          sub_section_id: base.subSectionId || '',
          sub_section_name: base.subSectionName || '',
          line_id: base.lineId || '',
          line_name: base.lineName || '',
          equipment_id: base.equipmentId || '',
          equipment_name: base.equipmentName || '',
          component_name: base.componentName || '',
          checkpoint_text: base.checkpointText || '',
          observation: base.observation || '',
          recommended_action: base.recommendedAction || '',
          responsible_person: base.responsiblePerson || '',
          responsible_department: base.responsibleDepartment || '',
          assigned_email: base.assignedEmail || '',
          cc_person: base.ccPerson || '',
          cc_email: base.ccEmail || '',
          target_date: base.targetDate || null,
          priority: base.priority || 'Medium',
          status: updates.status || base.status || 'Open',
          closure_remark: packedRemark,
          closure_photo_url: finalPhotoUrl !== undefined ? finalPhotoUrl : (base.closurePhotoUrl || null),
          closed_date: updates.status === 'Closed' ? (updates.closedDate || new Date().toISOString().substring(0, 10)) : null,
          created_at: base.createdAt || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const { error: upsertErr } = await supabase
          .from('action_items')
          .upsert([newRow], { onConflict: 'action_id' });

        if (upsertErr) {
          console.error('[Supabase UPSERT Action Item Error]:', upsertErr);
          throw upsertErr;
        }
      }

      return NextResponse.json({ success: true, photoUrl: finalPhotoUrl });
    }

    // 6. REQUEST ACCESS
    if (action === 'REQUEST_ACCESS') {
      const { name, email, department, password } = payload;
      const cleanEmail = email.trim().toLowerCase();
      const id = `REQ-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

      // Check if employee with this email already exists in supabase
      const { data: existingEmp } = await supabase
        .from('employees')
        .select('*')
        .eq('email', cleanEmail)
        .maybeSingle();

      const empId = existingEmp?.id || id;
      const empStatus = existingEmp?.status === 'Approved' ? 'Approved' : 'Pending';

      const { error } = await supabase.from('employees').upsert({
        id: empId,
        name: name.trim(),
        email: cleanEmail,
        department: department.trim() || 'General / Plant',
        role: existingEmp?.role || 'Viewer',
        status: empStatus,
        password: password || existingEmp?.password || '',
        email_participation: existingEmp?.email_participation || 'NONE',
        section_scope: existingEmp?.section_scope || 'ALL',
        trigger_on: existingEmp?.trigger_on || 'ANY_NG',
        active: true,
        created_at: existingEmp?.created_at || new Date().toISOString(),
        requested_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'email' });

      if (error) {
        console.error('[Supabase REQUEST_ACCESS error]:', error);
        throw error;
      }
      return NextResponse.json({ success: true, message: 'Access request submitted to database' });
    }

    // 7. APPROVE USER
    if (action === 'APPROVE_USER') {
      const { id, role, department, emailParticipation, sectionScope } = payload;
      const { error } = await supabase
        .from('employees')
        .update({
          role,
          department,
          email_participation: emailParticipation || 'NONE',
          section_scope: sectionScope || 'ALL',
          status: 'Approved',
          approved_at: new Date().toISOString(),
          approved_by: 'Admin',
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    // 7.5 REJECT USER
    if (action === 'REJECT_USER') {
      const { id } = payload;
      const { error } = await supabase
        .from('employees')
        .update({
          status: 'Rejected',
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    // 8. SAVE PLANT STRUCTURE
    if (action === 'SAVE_PLANT_STRUCTURE') {
      const { sections, subSections, lines, equipment } = payload;
      const now = new Date().toISOString();

      // 1. Try saving JSON structure to plant_structure table
      try {
        await supabase.from('plant_structure').upsert({
          id: 'current',
          data: { sections, subSections, lines, equipment },
          updated_at: now,
        });
      } catch (err) {
        console.warn('[Supabase save plant_structure json notice]:', err);
      }

      // 2. Try saving to individual tables if available
      try {
        if (sections && sections.length > 0) {
          const rows = sections.map((s: any) => ({
            id: s.id,
            name: s.name,
            description: s.description || '',
            active: s.active !== false,
            updated_at: now,
          }));
          await supabase.from('sections').upsert(rows);
        }
      } catch (_) {}

      try {
        if (subSections && subSections.length > 0) {
          const rows = subSections.map((ss: any) => ({
            id: ss.id,
            name: ss.name,
            section_id: ss.sectionId || ss.section_id,
            description: ss.description || '',
            active: ss.active !== false,
            updated_at: now,
          }));
          await supabase.from('sub_sections').upsert(rows);
        }
      } catch (_) {}

      try {
        if (lines && lines.length > 0) {
          const rows = lines.map((l: any) => ({
            id: l.id,
            name: l.name,
            section_id: l.sectionId || l.section_id,
            sub_section_id: l.subSectionId || l.sub_section_id,
            description: l.description || '',
            active: l.active !== false,
            updated_at: now,
          }));
          await supabase.from('lines').upsert(rows);
        }
      } catch (_) {}

      try {
        if (equipment && equipment.length > 0) {
          const rows = equipment.map((e: any) => ({
            id: e.id,
            name: e.name,
            section_id: e.sectionId || e.section_id,
            line_id: e.lineId || e.line_id,
            active: e.active !== false,
            updated_at: now,
          }));
          await supabase.from('equipment').upsert(rows);
        }
      } catch (_) {}

      return NextResponse.json({ success: true, message: 'Plant structure saved to cloud database' });
    }

    // 9. SAVE DIGEST SCHEDULE & ESCALATION CONFIG (OWNER ONLY)
    if (action === 'SAVE_DIGEST_CONFIG') {
      const { requesterEmail, config } = payload || {};
      if (!isPortalOwner(requesterEmail)) {
        return NextResponse.json(
          {
            success: false,
            message: 'Access Denied: Only the Portal Owner (mehul.chikhaliya@borosil.com) can modify Digest & Escalation settings.',
          },
          { status: 403 }
        );
      }

      const freq = Math.min(90, Math.max(1, Number(config?.frequencyDays) || DEFAULT_DIGEST_CONFIG.frequencyDays));
      const escDays = Math.min(180, Math.max(1, Number(config?.escalationDays) || DEFAULT_DIGEST_CONFIG.escalationDays));
      const coreCcEmails = parseEmailListInput(config?.coreCcEmails);
      const escalationCcEmails = parseEmailListInput(config?.escalationCcEmails);

      const cleanConfig: DigestScheduleConfig = {
        enabled: config?.enabled !== false,
        frequencyDays: freq,
        escalationDays: escDays,
        coreCcEmails: coreCcEmails.length > 0 ? coreCcEmails : DEFAULT_DIGEST_CONFIG.coreCcEmails,
        escalationCcEmails,
        sendTimeIstLabel: config?.sendTimeIstLabel || DEFAULT_DIGEST_CONFIG.sendTimeIstLabel,
        updatedAt: new Date().toISOString(),
        updatedBy: requesterEmail.trim().toLowerCase(),
      };

      const { error } = await supabase.from('sections').upsert({
        id: DIGEST_CONFIG_ROW_ID,
        name: 'System Digest Schedule Config',
        description: JSON.stringify(cleanConfig),
        active: false, // Hidden system record
        updated_at: cleanConfig.updatedAt,
      });

      if (error) throw error;
      return NextResponse.json({ success: true, config: cleanConfig, message: 'Digest & escalation settings saved.' });
    }

    // 10. SAVE DRAFT TO SUPABASE CLOUD (WITH PHOTO UPLOAD)
    if (action === 'SAVE_DRAFT') {
      const { header, states } = payload || {};
      const draftId = header?.auditId || `DRAFT-${Date.now()}`;
      const cleanHeader = { ...header, auditId: draftId, isDraft: true, updatedAt: new Date().toISOString() };

      const uploadedStates = await Promise.all(
        (states || []).map(async (st: any, idx: number) => {
          let finalPhotoUrl = st.photoUrl;
          if (finalPhotoUrl && typeof finalPhotoUrl === 'string' && finalPhotoUrl.startsWith('data:image')) {
            try {
              const parts = finalPhotoUrl.split(';base64,');
              const contentType = parts[0].split(':')[1] || 'image/jpeg';
              const buffer = Buffer.from(parts[1], 'base64');
              const fileName = `${draftId.replace(/[^a-zA-Z0-9_-]/g, '_')}_${idx}_${Date.now()}.jpg`;
              const filePath = `drafts/${fileName}`;

              const { error: uploadErr } = await supabase.storage
                .from('audit-photos')
                .upload(filePath, buffer, { contentType, upsert: true });

              if (!uploadErr) {
                const { data: urlData } = supabase.storage.from('audit-photos').getPublicUrl(filePath);
                if (urlData?.publicUrl) finalPhotoUrl = urlData.publicUrl;
              }
            } catch (pErr) {
              console.warn('[Draft photo upload notice]:', pErr);
            }
          }

          return {
            checkpointId: st.checkpointId || st.checkpoint?.id || '',
            checkpointText: st.checkpointText || st.checkpoint?.checkpointText || '',
            componentName: st.componentName || st.component?.name || st.checkpoint?.componentName || '',
            status: st.status || '',
            actualValue: st.actualValue || '',
            observationNotes: st.observationNotes || '',
            recommendedAction: st.recommendedAction || '',
            assignedDept: st.assignedDept || '',
            assignedTo: st.assignedTo || '',
            photoUrl: finalPhotoUrl || undefined,
          };
        })
      );

      const draftObj = { header: cleanHeader, states: uploadedStates };
      const { error } = await supabase.from('sections').upsert({
        id: `__SYS_DRAFT__${draftId}`,
        name: `Draft: ${cleanHeader.sectionName || cleanHeader.sectionId || 'Audit'} (${cleanHeader.auditorName || 'Auditor'})`,
        description: JSON.stringify(draftObj),
        active: false, // Hidden system record so it never enters Plant Structure
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;
      return NextResponse.json({ success: true, draft: draftObj });
    }

    // 11. DELETE CLOUD DRAFT
    if (action === 'DELETE_DRAFT') {
      const { auditId } = payload || {};
      if (auditId) {
        const { error } = await supabase
          .from('sections')
          .delete()
          .eq('id', `__SYS_DRAFT__${auditId}`);
        if (error) throw error;
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    console.error('[API /api/db POST Error]:', err);
    return NextResponse.json({ success: false, message: err?.message || 'Server error' }, { status: 500 });
  }
}
