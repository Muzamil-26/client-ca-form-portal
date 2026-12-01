const STATUSES=['Submitted','Filled by CA','Sent to Client','Approved','Uploaded','Fully Complete','Returned'];
function canFill(s){ return s==='Submitted'||s==='Returned'; }
function canApprove(s){ return s==='Sent to Client'; }
function canReturn(s){ return s==='Sent to Client'; }
function canDownloadXml(s){ return s==='Approved'||s==='Uploaded'||s==='Fully Complete'; }
function canMarkUploaded(s){ return canDownloadXml(s); }
function statusAfterUpload(sub){
  if(sub.uploadedFormA && sub.uploadedFormB) return 'Fully Complete';
  if(sub.uploadedFormA || sub.uploadedFormB) return 'Uploaded';
  return sub.status;
}
module.exports={STATUSES,canFill,canApprove,canReturn,canDownloadXml,canMarkUploaded,statusAfterUpload};
