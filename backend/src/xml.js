function escapeXml(v){
  if(v===undefined||v===null) return '';
  return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}
const FIELDS=['clientName','email','phone','pan','country','timezone','currency','assessmentYear','financialYear','incomeSalary','incomeBusiness','incomeOther','deductions','tdsPaid','taxPayable','notes'];
function tag(name){ return name.charAt(0).toUpperCase()+name.slice(1); }
function build(sub, root, formName){
  const lines=[];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(`<${root}>`);
  lines.push(`  <FormName>${escapeXml(formName)}</FormName>`);
  lines.push(`  <SubmissionId>${escapeXml(sub.id)}</SubmissionId>`);
  lines.push(`  <Status>${escapeXml(sub.status)}</Status>`);
  for(const f of FIELDS){ lines.push(`  <${tag(f)}>${escapeXml(sub[f])}</${tag(f)}>`); }
  lines.push(`  <UploadedFormA>${sub.uploadedFormA?'true':'false'}</UploadedFormA>`);
  lines.push(`  <UploadedFormB>${sub.uploadedFormB?'true':'false'}</UploadedFormB>`);
  lines.push(`</${root}>`);
  return lines.join('\n');
}
function generateFormAXml(sub){ return build(sub,'FormA','Form A'); }
function generateFormBXml(sub){ return build(sub,'FormB','Form B'); }
module.exports={escapeXml,generateFormAXml,generateFormBXml,FIELDS};
