import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || 'https://nywznyvvqhiiktvoskkv.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_wEYpcobIlO1eWIjA7cRdFQ_SkMrwmpZ';

async function lookupEmployeeDepartment(personName?: string | null): Promise<string | null> {
  const cleanName = String(personName || '').trim().toLowerCase();
  if (!cleanName) return null;
  try {
    const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });
    const { data, error } = await supabase.from('employees').select('name, department');
    if (error || !Array.isArray(data)) return null;
    const exact = data.find((e: any) => String(e.name || '').trim().toLowerCase() === cleanName);
    if (exact?.department) return exact.department;
    const partial = data.find((e: any) => {
      const n = String(e.name || '').trim().toLowerCase();
      return n && (n.includes(cleanName) || cleanName.includes(n));
    });
    return partial?.department || null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      to,
      cc,
      subject,
      header,
      results,
      actions,
      customHtml,
      type,
      actionClosure,
      department,
    } = body;

    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER || 'process.qa@borosil.com';
    const pass = process.env.SMTP_PASSWORD || 'mkse ghmg fuua uncx';
    const fromAddress = process.env.SMTP_FROM || `Process QA <${user}>`;

    if (!to && !cc) {
      return NextResponse.json(
        { status: 'ERROR', message: 'Recipient email address (TO or CC) is required.' },
        { status: 400 }
      );
    }

    const emailAttachments: any[] = [];
    let htmlContent = customHtml;

    if (!htmlContent && (type === 'ACTION_CLOSURE' || type === 'ACTION_PENDING_VERIFICATION') && actionClosure) {
      const act = actionClosure;
      const isPendingVerification = type === 'ACTION_PENDING_VERIFICATION';
      let findingPhotoHtml = '';
      let afterPhotoHtml = '';
      let hasFindingPhoto = false;
      let hasAfterPhoto = false;

      if (act.photoUrl) {
        if (act.photoUrl.startsWith('data:image')) {
          const cid = `finding_photo_${Date.now()}`;
          const parts = act.photoUrl.split(';base64,');
          const mime = parts[0].split(':')[1] || 'image/jpeg';
          const buffer = Buffer.from(parts[1], 'base64');
          emailAttachments.push({
            filename: `Finding_${act.actionId}.jpg`,
            content: buffer,
            contentType: mime,
            cid,
          });
          findingPhotoHtml = `<a href="cid:${cid}" target="_blank" title="Click to view full photo"><img src="cid:${cid}" style="max-width: 220px; max-height: 160px; border-radius: 6px; border: 1px solid #cbd5e1; display: block; margin: 0 auto;" /></a>`;
          hasFindingPhoto = true;
        } else if (act.photoUrl.startsWith('http')) {
          findingPhotoHtml = `<a href="${act.photoUrl}" target="_blank" title="Click to view full photo"><img src="${act.photoUrl}" style="max-width: 220px; max-height: 160px; border-radius: 6px; border: 1px solid #cbd5e1; display: block; margin: 0 auto;" /></a>`;
          hasFindingPhoto = true;
        }
      }

      if (act.closurePhotoUrl) {
        if (act.closurePhotoUrl.startsWith('data:image')) {
          const cid = `after_photo_${Date.now()}`;
          const parts = act.closurePhotoUrl.split(';base64,');
          const mime = parts[0].split(':')[1] || 'image/jpeg';
          const buffer = Buffer.from(parts[1], 'base64');
          emailAttachments.push({
            filename: `Closure_${act.actionId}.jpg`,
            content: buffer,
            contentType: mime,
            cid,
          });
          afterPhotoHtml = `<a href="cid:${cid}" target="_blank" title="Click to view full photo"><img src="cid:${cid}" style="max-width: 220px; max-height: 160px; border-radius: 6px; border: 2px solid #10b981; display: block; margin: 0 auto;" /></a>`;
          hasAfterPhoto = true;
        } else if (act.closurePhotoUrl.startsWith('http')) {
          afterPhotoHtml = `<a href="${act.closurePhotoUrl}" target="_blank" title="Click to view full photo"><img src="${act.closurePhotoUrl}" style="max-width: 220px; max-height: 160px; border-radius: 6px; border: 2px solid #10b981; display: block; margin: 0 auto;" /></a>`;
          hasAfterPhoto = true;
        }
      }

      let photoSectionHtml = '';
      if (hasFindingPhoto && hasAfterPhoto) {
        photoSectionHtml = `
          <div style="margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse; text-align: center;">
              <tr>
                <th style="width: 50%; padding: 8px; font-size: 13px; color: #b91c1c; background-color: #fef2f2; border: 1px solid #fecaca; font-weight: bold;">
                  Finding (Before Photo)
                </th>
                <th style="width: 50%; padding: 8px; font-size: 13px; color: #15803d; background-color: #f0fdf4; border: 1px solid #bbf7d0; font-weight: bold;">
                  Resolved (After Evidence Photo)
                </th>
              </tr>
              <tr>
                <td style="padding: 12px; border: 1px solid #e2e8f0; vertical-align: middle;">
                  ${findingPhotoHtml}
                </td>
                <td style="padding: 12px; border: 1px solid #e2e8f0; vertical-align: middle;">
                  ${afterPhotoHtml}
                </td>
              </tr>
            </table>
          </div>
        `;
      } else if (hasFindingPhoto) {
        photoSectionHtml = `
          <div style="margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse; text-align: center;">
              <tr>
                <th style="padding: 8px; font-size: 13px; color: #b91c1c; background-color: #fef2f2; border: 1px solid #fecaca; font-weight: bold;">
                  Finding (Before Photo)
                </th>
              </tr>
              <tr>
                <td style="padding: 12px; border: 1px solid #e2e8f0; vertical-align: middle;">
                  ${findingPhotoHtml}
                </td>
              </tr>
            </table>
          </div>
        `;
      } else if (hasAfterPhoto) {
        photoSectionHtml = `
          <div style="margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse; text-align: center;">
              <tr>
                <th style="padding: 8px; font-size: 13px; color: #15803d; background-color: #f0fdf4; border: 1px solid #bbf7d0; font-weight: bold;">
                  Resolved (After Evidence Photo)
                </th>
              </tr>
              <tr>
                <td style="padding: 12px; border: 1px solid #e2e8f0; vertical-align: middle;">
                  ${afterPhotoHtml}
                </td>
              </tr>
            </table>
          </div>
        `;
      }

      const closedDt = act.closedDate || new Date().toISOString().substring(0, 10);
      const lineEquip = `${act.lineName || act.lineId || 'Line'}${act.equipmentName ? ` - ${act.equipmentName}` : ''}`;
      const auditorDisplayName = act.auditorName || act.auditor || 'Engineering Auditor';

      const badgeHtml = isPendingVerification
        ? `<span style="display: inline-block; background-color: #d97706; color: #ffffff; padding: 5px 14px; border-radius: 6px; font-weight: bold; font-size: 13px; letter-spacing: 0.5px;">ACTION RESOLVED — PENDING SHOP-FLOOR ADMIN VERIFICATION</span>`
        : `<span style="display: inline-block; background-color: #10b981; color: #ffffff; padding: 5px 14px; border-radius: 6px; font-weight: bold; font-size: 13px; letter-spacing: 0.5px;">AUDIT DEVIATION PHYSICALLY VERIFIED &amp; CLOSED</span>`;

      const introHtml = isPendingVerification
        ? `
          <p style="margin-top: 10px;">Dear Admin &amp; QA Team,</p>
          <p>The following audit deviation has been marked as <strong>RESOLVED</strong> by the responsible engineering department lead (<strong>${act.resolvedBy || act.responsiblePerson || 'Engineer'}</strong>). RCA, Corrective/Preventive action, and after-evidence photos have been submitted.</p>
          <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 12px 16px; margin: 14px 0; color: #92400e; font-size: 13px; line-height: 1.5;">
            🔍 <strong>Physical Shop-Floor Verification Required:</strong> In accordance with the audit closure governance, please <strong>inspect this equipment in actual on the shop floor</strong> to verify the physical resolution, then confirm official closure in the Audit Portal.
          </div>
        `
        : `
          <p style="margin-top: 10px;">Dear Team,</p>
          <p>Please note that the following deviation identified during the Engineering Audit has been <strong>physically verified in actual on the shop floor and officially closed</strong>.</p>
        `;

      const resolvedByDept =
        act.resolvedByDepartment ||
        (await lookupEmployeeDepartment(act.resolvedBy || act.responsiblePerson)) ||
        act.responsibleDepartment ||
        'Department Engineer';
      const verifiedByDept =
        act.verifiedByDepartment ||
        (await lookupEmployeeDepartment(act.verifiedBy || act.closedBy)) ||
        'Audit / QA Lead';

      const capaRowsHtml = isPendingVerification
        ? `
          <tr>
            <td class="capa-lbl">Submitted / Resolved By:</td>
            <td class="capa-val"><strong>${act.resolvedBy || act.responsiblePerson}</strong> (${resolvedByDept})</td>
          </tr>
          <tr>
            <td class="capa-lbl">Resolution Date:</td>
            <td class="capa-val"><strong>${act.resolvedDate || closedDt}</strong></td>
          </tr>
          <tr>
            <td class="capa-lbl">Current Status:</td>
            <td class="capa-val"><span style="background-color: #fef3c7; color: #92400e; padding: 2px 8px; border-radius: 4px; font-weight: bold;">Pending Admin Shop-Floor Verification</span></td>
          </tr>
          <tr>
            <td class="capa-lbl">Target Closure Date (TCD):</td>
            <td class="capa-val">${act.targetClosureDate || act.targetDate || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Root Cause Analysis (RCA):</td>
            <td class="capa-val">${act.rootCause || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Corrective Action Taken:</td>
            <td class="capa-val">${act.correctiveAction || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Preventive Action (CAPA):</td>
            <td class="capa-val">${act.preventiveAction || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Maintenance Remarks / SAP Order:</td>
            <td class="capa-val">${act.closureRemark || '-'}</td>
          </tr>
        `
        : `
          <tr>
            <td class="capa-lbl">Verified in Actual &amp; Closed By:</td>
            <td class="capa-val"><strong>${act.verifiedBy || act.closedBy || 'Admin'}</strong> (${verifiedByDept})</td>
          </tr>
          <tr>
            <td class="capa-lbl">Verification &amp; Closure Date:</td>
            <td class="capa-val"><strong>${act.verifiedDate || closedDt}</strong></td>
          </tr>
          ${act.adminVerificationRemarks ? `
          <tr>
            <td class="capa-lbl">Admin Verification Remarks:</td>
            <td class="capa-val"><strong style="color: #047857;">${act.adminVerificationRemarks}</strong></td>
          </tr>` : ''}
          <tr>
            <td class="capa-lbl">Resolved By (Engineer):</td>
            <td class="capa-val">${act.resolvedBy || act.responsiblePerson || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Target Closure Date (TCD):</td>
            <td class="capa-val">${act.targetClosureDate || act.targetDate || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Root Cause Analysis (RCA):</td>
            <td class="capa-val">${act.rootCause || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Corrective Action Taken:</td>
            <td class="capa-val">${act.correctiveAction || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Preventive Action (CAPA):</td>
            <td class="capa-val">${act.preventiveAction || '-'}</td>
          </tr>
          <tr>
            <td class="capa-lbl">Maintenance Remarks / SAP Order:</td>
            <td class="capa-val">${act.closureRemark || '-'}</td>
          </tr>
        `;

      htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Calibri, Arial, Helvetica, sans-serif; font-size: 14px; color: #1e293b; line-height: 1.5; background-color: #ffffff; margin: 0; padding: 20px; }
            .container { max-width: 880px; margin: 0 auto; }
            .card { background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px 20px; margin: 16px 0; }
            .capa-card { background-color: ${isPendingVerification ? '#fffbeb' : '#f0fdf4'}; border: 1px solid ${isPendingVerification ? '#fde68a' : '#bbf7d0'}; border-radius: 8px; padding: 18px 22px; margin: 16px 0; }
            .info-table { width: 100%; border-collapse: collapse; font-size: 13px; }
            .info-table td { padding: 6px 6px; }
            .info-lbl { color: #64748b; font-weight: bold; width: 22%; }
            .info-val { color: #0f172a; width: 28%; font-weight: 600; }
            .capa-lbl { color: ${isPendingVerification ? '#92400e' : '#166534'}; font-weight: bold; width: 28%; }
            .capa-val { color: #0f172a; width: 72%; }
            .heading { font-size: 15px; font-weight: bold; color: #0f172a; margin: 0 0 10px 0; }
            .portal-btn { display: inline-block; background-color: #0284c7; color: #ffffff !important; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div style="margin-bottom: 16px;">
              ${badgeHtml}
              <span style="font-size: 13px; color: #475569; font-weight: bold; margin-left: 12px;">Action ID: ${act.actionId}</span>
            </div>

            ${introHtml}

            <!-- Deviation Overview -->
            <div class="card">
              <div class="heading" style="color: #1e40af;">Audit &amp; Checkpoint Information</div>
              <table class="info-table">
                <tr>
                  <td class="info-lbl">Auditor Name</td>
                  <td class="info-val">${auditorDisplayName}</td>
                  <td class="info-lbl">Audit ID</td>
                  <td class="info-val">${act.auditId || '-'}</td>
                </tr>
                <tr>
                  <td class="info-lbl">Section</td>
                  <td class="info-val">${act.sectionName || act.sectionId || '-'}</td>
                  <td class="info-lbl">Line / Equipment</td>
                  <td class="info-val">${lineEquip}</td>
                </tr>
                <tr>
                  <td class="info-lbl">Component</td>
                  <td class="info-val" colspan="3">${act.componentName}</td>
                </tr>
                <tr>
                  <td class="info-lbl">Checkpoint</td>
                  <td class="info-val" colspan="3">${act.checkpointText}</td>
                </tr>
                <tr>
                  <td class="info-lbl">Original Observation</td>
                  <td class="info-val" colspan="3" style="color: #dc2626; font-weight: bold;">${act.observation || '-'}</td>
                </tr>
              </table>
            </div>

            <!-- CAPA & Closure Resolution Details -->
            <div class="capa-card">
              <div class="heading" style="color: ${isPendingVerification ? '#b45309' : '#15803d'};">
                ${isPendingVerification ? 'Submitted Resolution &amp; CAPA' : 'Resolution &amp; CAPA Summary'}
              </div>
              <table class="info-table">
                ${capaRowsHtml}
              </table>
            </div>

            <!-- Evidence Photos Section -->
            ${photoSectionHtml}

            <div style="text-align: center; margin: 30px 0;">
              <a href="https://brl-engineering-audit.vercel.app/?tab=actions${act.actionId ? `&actionId=${encodeURIComponent(act.actionId)}` : ''}" class="portal-btn" style="color: #ffffff !important;">
                ${isPendingVerification ? 'Inspect &amp; Verify Action in Portal →' : 'View Closed Point in Portal →'}
              </a>
            </div>

            <p style="margin-top: 25px; color: #1e293b; font-size: 13px;">
              Regards,<br/>
              <strong>Process QA</strong>
            </p>
          </div>
        </body>
        </html>
      `;
    } else if (!htmlContent && header) {
      // Display deviations grouped department-wise in a single consolidated email (or single department if scoped)
      const itemsToDisplay = (actions && actions.length > 0)
        ? actions
        : ((results || []).filter((r: any) => r.status === 'NG' || r.status === 'Observation'));

      const renderDeviationRow = (item: any, sr: number, cidPrefix: string, idx: number) => {
        const matchingResult = (results || []).find(
          (r: any) =>
            (r.checkpointText &&
              item.checkpointText &&
              r.checkpointText.trim() === item.checkpointText.trim() &&
              (!item.componentName || !r.componentName || r.componentName.trim() === item.componentName.trim())) ||
            (r.checkpointId && item.checkpointId && r.checkpointId === item.checkpointId)
        ) || {};

        const component = item.componentName || item.comp || matchingResult.componentName || '-';
        const checkpoint = item.checkpointText || item.ck || matchingResult.checkpointText || '-';
        const stdParam = item.standardParameter || matchingResult.standardParameter || '-';
        const actualVal = item.observation || item.actualValue || item.obs || matchingResult.actualValue || 'NG';
        const recAction = item.recommendedAction || item.act || matchingResult.recommendedAction || 'Inspect and rectify deviation';
        const remarks = item.observation || item.observationNotes || matchingResult.observationNotes || '-';
        const impact = item.whatImpactIfThisPartGetsFail || item.impactOfFailure || matchingResult.whatImpactIfThisPartGetsFail || matchingResult.impactOfFailure || 'Operational wear / equipment stoppage risk';

        let photoHtml = '<span style="color: #94a3b8; font-size: 11px;">-</span>';
        const pUrl = item.photoUrl || matchingResult.photoUrl;
        if (pUrl) {
          if (pUrl.startsWith('data:image')) {
            const cid = `${cidPrefix}_sr_${sr}`;
            const parts = pUrl.split(';base64,');
            const mime = parts[0].split(':')[1] || 'image/jpeg';
            const buffer = Buffer.from(parts[1], 'base64');
            emailAttachments.push({
              filename: `Audit_${header.auditId}_${cidPrefix}_Sr${sr}.jpg`,
              content: buffer,
              contentType: mime,
              cid,
            });
            photoHtml = `
              <a href="cid:${cid}" target="_blank" title="Click to view full image">
                <img src="cid:${cid}" alt="Photo evidence" style="max-width: 120px; max-height: 95px; border-radius: 4px; border: 1px solid #cbd5e1; display: block; margin: 0 auto;" />
              </a>
            `;
          } else if (pUrl.startsWith('http')) {
            photoHtml = `
              <a href="${pUrl}" target="_blank" title="Click to view full screen photo">
                <img src="${pUrl}" alt="Photo evidence" style="max-width: 120px; max-height: 95px; border-radius: 4px; border: 1px solid #cbd5e1; display: block; margin: 0 auto;" />
              </a>
            `;
          }
        }

        const pointUrl = item.actionId
          ? `https://brl-engineering-audit.vercel.app/?tab=actions&actionId=${encodeURIComponent(item.actionId)}`
          : `https://brl-engineering-audit.vercel.app/?tab=actions${header?.auditId ? `&auditId=${encodeURIComponent(header.auditId)}` : ''}`;
        const openPointBtnHtml = `
          <div style="margin-top: 6px;">
            <a href="${pointUrl}" target="_blank" style="display: inline-block; background-color: #0284c7; color: #ffffff !important; padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; text-decoration: none; white-space: nowrap;">
              Open Point →
            </a>
          </div>
        `;

        return `
          <tr style="border-bottom: 1px solid #cbd5e1; font-size: 12px; vertical-align: top; background-color: ${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
            <td style="padding: 8px 6px; font-weight: bold; text-align: center; border: 1px solid #cbd5e1; white-space: nowrap; font-family: Consolas, monospace; color: #1e3a5f; font-size: 11px;">${item.actionId || sr}</td>
            <td style="padding: 8px 8px; border: 1px solid #cbd5e1; font-weight: 600; color: #0f172a;">${component}</td>
            <td style="padding: 8px 8px; border: 1px solid #cbd5e1; color: #334155;">${checkpoint}</td>
            <td style="padding: 8px 8px; border: 1px solid #cbd5e1; color: #475569;">${stdParam}</td>
            <td style="padding: 8px 8px; border: 1px solid #cbd5e1; color: #dc2626; font-weight: bold;">${actualVal}</td>
            <td style="padding: 8px 8px; border: 1px solid #cbd5e1; color: #0284c7; font-weight: 500;">${recAction}</td>
            <td style="padding: 8px 8px; border: 1px solid #cbd5e1; color: #1e293b;">${remarks}</td>
            <td style="padding: 8px 8px; border: 1px solid #cbd5e1; color: #475569;">${impact}</td>
            <td style="padding: 8px 6px; border: 1px solid #cbd5e1; text-align: center;">${photoHtml}${openPointBtnHtml}</td>
          </tr>
        `;
      };

      // Group deviations department-wise
      const deptGroupMap = new Map<string, any[]>();
      itemsToDisplay.forEach((item: any) => {
        const deptName = (item.responsibleDepartment || department || 'General Engineering').trim() || 'General Engineering';
        if (!deptGroupMap.has(deptName)) deptGroupMap.set(deptName, []);
        deptGroupMap.get(deptName)!.push(item);
      });
      const deptGroups = Array.from(deptGroupMap.entries());

      const deptSummaryRowsHtml = deptGroups
        .map(([deptName, deptItems], gIdx) => {
          const fprLeads = Array.from(
            new Set(deptItems.map((d: any) => (d.responsiblePerson || '').trim()).filter(Boolean))
          ).join(', ') || `${deptName} Lead`;
          const hodNames = Array.from(
            new Set(deptItems.map((d: any) => (d.ccPerson || '').trim()).filter(Boolean))
          ).join(', ') || '-';
          return `
            <tr style="background-color: ${gIdx % 2 === 1 ? '#f8fafc' : '#ffffff'}; font-size: 12px;">
              <td style="padding: 7px 10px; border: 1px solid #cbd5e1; font-weight: bold; color: #1a5276;">${deptName}</td>
              <td style="padding: 7px 10px; border: 1px solid #cbd5e1; color: #0f172a; font-weight: 600;">${fprLeads}</td>
              <td style="padding: 7px 10px; border: 1px solid #cbd5e1; color: #475569;">${hodNames}</td>
              <td style="padding: 7px 10px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: #dc2626;">${deptItems.length}</td>
            </tr>
          `;
        })
        .join('');

      const departmentSectionsHtml = deptGroups
        .map(([deptName, deptItems], gIdx) => {
          const fprLeads = Array.from(
            new Set(deptItems.map((d: any) => (d.responsiblePerson || '').trim()).filter(Boolean))
          ).join(', ');
          const cidPrefix = `dept${gIdx + 1}`;
          const rowsHtml = deptItems
            .map((item: any, idx: number) => renderDeviationRow(item, idx + 1, cidPrefix, idx))
            .join('');

          return `
            <div style="margin-top: 22px; margin-bottom: 20px;">
              <div style="background-color: #1e3a5f; color: #ffffff; padding: 9px 14px; border-radius: 6px 6px 0 0; font-size: 13px; font-weight: bold;">
                ${deptGroups.length > 1 ? `${gIdx + 1}. ` : ''}${deptName} Department — ${deptItems.length} Deviation${deptItems.length > 1 ? 's' : ''}${fprLeads ? ` &nbsp;|&nbsp; <span style="font-weight: normal; color: #bae6fd;">FPR: ${fprLeads}</span>` : ''}
              </div>
              <table class="dev-table" style="margin-top: 0;">
                <thead>
                  <tr>
                    <th style="width: 110px; text-align: center;">Point ID</th>
                    <th>Component</th>
                    <th>Checkpoint</th>
                    <th>Standard Parameter</th>
                    <th>Actual Value</th>
                    <th>Recommended Action</th>
                    <th>Remarks</th>
                    <th>Potential Impact</th>
                    <th style="text-align: center; width: 135px;">Photo &amp; Direct Link</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>
            </div>
          `;
        })
        .join('');

      const formatISTDate = (dateVal?: string, timeVal?: string): string => {
        if (!dateVal) return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
        try {
          const clean = dateVal.split('T')[0];
          const parts = clean.split('-');
          if (parts.length === 3) {
            const y = parts[0];
            const m = parseInt(parts[1], 10);
            const d = parts[2];
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const mon = months[m - 1] || parts[1];
            return timeVal ? `${d}-${mon}-${y} at ${timeVal}` : `${d}-${mon}-${y}`;
          }
          return new Date(dateVal).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
        } catch {
          return dateVal;
        }
      };

      const auditDateDisplay = formatISTDate(header.date, header.time);
      const lineEquip = `${header.lineName || header.lineId || 'Line'}${header.equipmentName ? ` – ${header.equipmentName}` : ''}`;

      const assignedFprNamesList = Array.from(
        new Set(
          itemsToDisplay
            .map((d: any) => (d.responsiblePerson || '').trim())
            .filter(Boolean)
        )
      ) as string[];
      const assignedFprDisplay =
        assignedFprNamesList.length > 0
          ? assignedFprNamesList.join(', ')
          : `${department || 'Engineering'} FPR Lead`;
      const fprAddressedNames =
        assignedFprNamesList.length > 0
          ? assignedFprNamesList
              .map((n) => (/^(mr|ms|mrs|dr|shri)\.?\s/i.test(n) ? n : `Mr. ${n}`))
              .join(', ')
          : 'Concerned FPR Lead';
      const fprHonorificLine = `${fprAddressedNames} — Please resolve ${itemsToDisplay.length > 1 ? 'these open deviation points' : 'this open deviation point'} at the earliest and update RCA, CAPA &amp; After-Action Photo in the portal.`;
      const auditPortalUrl = header?.auditId
        ? `https://brl-engineering-audit.vercel.app/?tab=actions&auditId=${encodeURIComponent(header.auditId)}`
        : 'https://brl-engineering-audit.vercel.app/?tab=actions';

      htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Calibri, Arial, Helvetica, sans-serif; font-size: 14px; color: #1e293b; line-height: 1.5; background-color: #ffffff; margin: 0; padding: 20px; }
            .container { max-width: 980px; margin: 0 auto; }
            .info-card { background-color: #ebf5fb; border: 1px solid #d4e6f1; border-radius: 8px; padding: 18px 22px; margin: 16px 0 20px 0; }
            .info-table { width: 100%; border-collapse: collapse; font-size: 13px; }
            .info-table td { padding: 6px 6px; }
            .info-lbl { color: #566573; font-weight: bold; width: 16%; }
            .info-val { color: #17202a; width: 34%; }
            .heading { font-size: 15px; font-weight: bold; color: #1a5276; margin: 0 0 12px 0; }
            .sub-heading { font-size: 15px; font-weight: bold; color: #1a5276; margin: 18px 0 10px 0; }
            .dev-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; margin-bottom: 16px; }
            .dev-table th { background-color: #1a5276; color: #ffffff; padding: 8px 8px; text-align: left; font-weight: bold; border: 1px solid #1a5276; font-size: 12px; }
            .portal-btn { display: inline-block; background-color: #0284c7; color: #ffffff !important; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <p style="margin-top: 0;">Dear Team,</p>
            <p>Please review the department-wise deviations identified during today's Engineering Audit. Concerned FPR leads are requested to take corrective action and upload closure details with after-action photos in the portal.</p>

            <div class="info-card">
              <div class="heading">Audit Information</div>
              <table class="info-table">
                <tr>
                  <td class="info-lbl">Audit Date</td>
                  <td class="info-val" style="font-weight: bold; color: #1a5276;">${auditDateDisplay}</td>
                  <td class="info-lbl">Auditor</td>
                  <td class="info-val">${header.auditorName || 'Mehul'}</td>
                </tr>
                <tr>
                  <td class="info-lbl">Section</td>
                  <td class="info-val">${header.sectionName || header.sectionId}</td>
                  <td class="info-lbl">Sub Section</td>
                  <td class="info-val">${header.subSectionName || header.subSectionId || '-'}</td>
                </tr>
                <tr>
                  <td class="info-lbl">Line / Machine</td>
                  <td class="info-val">${lineEquip}</td>
                  <td class="info-lbl">Total Deviations</td>
                  <td class="info-val" style="font-weight: bold; color: #dc2626;">${itemsToDisplay.length} Point${itemsToDisplay.length > 1 ? 's' : ''} across ${deptGroups.length} Dept${deptGroups.length > 1 ? 's' : ''}</td>
                </tr>
                <tr>
                  <td class="info-lbl">Assigned FPR</td>
                  <td class="info-val" style="font-weight: bold; color: #0f172a;">${assignedFprDisplay}</td>
                  <td class="info-lbl">Department(s)</td>
                  <td class="info-val">${deptGroups.map(([d]) => d).join(', ') || department || '-'}</td>
                </tr>
              </table>
              <div style="margin-top: 10px; padding: 9px 12px; background-color: #fffbeb; border-left: 4px solid #d97706; border-radius: 4px; font-size: 13px; color: #92400e; font-weight: 600;">
                ${fprHonorificLine}
              </div>
            </div>

            ${deptGroups.length > 1 ? `
            <div class="sub-heading">Department-Wise Deviation Summary</div>
            <table class="dev-table" style="margin-bottom: 20px;">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>FPR Lead (TO)</th>
                  <th>HOD CC</th>
                  <th style="text-align: center; width: 110px;">Open Points</th>
                </tr>
              </thead>
              <tbody>
                ${deptSummaryRowsHtml}
              </tbody>
            </table>
            ` : ''}

            ${departmentSectionsHtml}

            <div style="text-align: center; margin: 30px 0;">
              <a href="${auditPortalUrl}" class="portal-btn" style="color: #ffffff !important;">
                View These Audit Points in Portal →
              </a>
            </div>

            <p style="color: #334155; font-size: 13px;">
              Kindly review your department's engineering observations above and ensure timely closure with RCA, CAPA, and after-action photos in the BRL Engineering Audit System.
            </p>

            <p style="margin-top: 25px; color: #1e293b; font-size: 13px;">
              Regards,<br/>
              <strong>Process QA</strong>
            </p>
          </div>
        </body>
        </html>
      `;
    }

    // Format Subject: ENGINEERING AUDIT DEVIATIONS – BL#1 – Mechanical, Electrical (18-Aug-2026 at 07:18)
    const auditDt = header?.date ? new Date(header.date) : new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = String(auditDt.getDate()).padStart(2, '0');
    const mon = months[auditDt.getMonth()];
    const yr = auditDt.getFullYear();
    const tm = header?.time || auditDt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const formattedDateTime = `${day}-${mon}-${yr} at ${tm}`;
    const lineEquip = `${header?.lineName || header?.lineId || 'Line'}${header?.equipmentName ? ` – ${header.equipmentName}` : ''}`;
    const uniqueDeptsFromActions = Array.from(
      new Set(
        ((actions || []) as any[])
          .map((a: any) => (a.responsibleDepartment || '').trim())
          .filter(Boolean)
      )
    );
    const deptTag = department
      ? ` – ${department}`
      : uniqueDeptsFromActions.length > 0
      ? ` – ${uniqueDeptsFromActions.join(', ')}`
      : '';
    const finalSubject = subject || `ENGINEERING AUDIT DEVIATION${deptTag} – ${lineEquip} (${formattedDateTime})`;

    // Configure transporter
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: pass ? {
        user,
        pass,
      } : undefined,
      tls: {
        rejectUnauthorized: false,
      },
    });

    const ADMIN_EMAIL = 'mehul.chikhaliya@borosil.com';

    // Normalize TO recipients (properly splitting comma-separated items and trimming)
    const rawTo = Array.isArray(to) ? to : (to ? [to] : []);
    const toRecipients: string[] = Array.from(
      new Set(
        rawTo
          .flatMap((s: any) => (typeof s === 'string' ? s.split(',') : []))
          .map((s: string) => s.trim().toLowerCase())
          .filter(Boolean)
      )
    );

    // If TO is empty, route to ADMIN_EMAIL
    if (toRecipients.length === 0) {
      toRecipients.push(ADMIN_EMAIL);
    }

    // Normalize CC recipients
    const rawCc = Array.isArray(cc) ? cc : (cc ? [cc] : []);
    const ccRecipients: string[] = Array.from(
      new Set(
        rawCc
          .flatMap((s: any) => (typeof s === 'string' ? s.split(',') : []))
          .map((s: string) => s.trim().toLowerCase())
          .filter((s: string) => Boolean(s) && !toRecipients.includes(s))
      )
    );

    const hasAdmin =
      toRecipients.some((e: string) => e.toLowerCase() === ADMIN_EMAIL.toLowerCase()) ||
      ccRecipients.some((e: string) => e.toLowerCase() === ADMIN_EMAIL.toLowerCase());

    if (!hasAdmin) {
      ccRecipients.push(ADMIN_EMAIL);
    }

    // Automatically CC the logged in Auditor who submitted the audit
    const auditorMail = (body.auditorEmail || header?.auditorEmail || actionClosure?.auditorEmail || '').trim().toLowerCase();
    if (auditorMail) {
      const hasAuditor =
        toRecipients.some((e: string) => e.toLowerCase() === auditorMail) ||
        ccRecipients.some((e: string) => e.toLowerCase() === auditorMail);
      if (!hasAuditor) {
        ccRecipients.push(auditorMail);
      }
    }

    const mailOptions: any = {
      from: fromAddress,
      to: toRecipients.join(', '),
      subject: finalSubject,
      html: htmlContent,
      attachments: emailAttachments,
    };

    if (ccRecipients.length > 0) {
      mailOptions.cc = ccRecipients.join(', ');
    }

    const info = await transporter.sendMail(mailOptions);
    console.log('[SMTP Success]: Email sent messageId:', info.messageId, 'Subject:', finalSubject);

    return NextResponse.json({
      status: 'SUCCESS',
      message: `Email successfully sent to ${mailOptions.to}`,
      messageId: info.messageId,
    });
  } catch (err: any) {
    console.error('[SMTP Send Error]:', err);
    return NextResponse.json(
      {
        status: 'ERROR',
        message: err?.message || 'Failed to dispatch email via SMTP',
      },
      { status: 500 }
    );
  }
}
