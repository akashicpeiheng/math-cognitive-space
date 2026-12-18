import { checkBundle } from '../core/formal/kernel.mjs';
import { fingerprint, matchCertificate } from '../shared/research-logic.mjs';

/** Check the exact submitted theory, conclusion and hypotheses before replay.
 * Neither a matching digest nor a previously imported report can pass replay. */
export async function verifyResearchProof(problem, bundle, repoRoot) {
  const match = matchCertificate(problem,bundle);
  const provenance = { problemDigest:fingerprint(problem ?? null), certificateDigest:fingerprint(bundle ?? null), used:match.used };
  if (!match.ok) return { ...provenance, status:'mismatch', message:match.reason, ranAt:new Date().toISOString() };
  try {
    const result = await checkBundle(bundle,{repoRoot, timeoutMs:10000,
      python:process.env.MCS_WEB_PYTHON || (process.platform==='win32'?'python':'python3')});
    const {status, checker, checkerSha256, proofSha256, theorySha256, ranAt}=result;
    const receipt={...provenance,status,checker,checkerSha256,proofSha256,theorySha256,ranAt,kernelFormallyVerified:false};
    if (status!=='passed') return {...receipt, message:result.step ? 'step '+result.step : status};
    if (theorySha256!==fingerprint(bundle.theory) || proofSha256!==fingerprint(bundle.proofs.main) ||
        fingerprint(result.openHypotheses)!==fingerprint(bundle.proofs.main.open_hypotheses)) {
      return {...receipt,status:'mismatch',message:'核对记录与提交的证书不一致 · Inconsistent replay receipt'};
    }
    return receipt;
  } catch {
    return {...provenance,status:'unavailable',message:'请检查本机 Python 与 MCS 内核 · Check local Python and MCS kernel',ranAt:new Date().toISOString()};
  }
}
