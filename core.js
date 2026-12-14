/* Pure functions shared by browser and Node tests. */
(function(root){
const statuses=["unprocessed","interested","preparing","draft","submitted","waiting","replied","task","interview","waitlist","offer","rejected","withdrawn","archived"];
const responseStates=["replied","task","interview","waitlist","offer","rejected"];
const submittedStates=["submitted","waiting",...responseStates];
const initial=()=>({applications:{},favorites:[],preferences:{fields:"",exclude:"",regions:"",types:"",degree:"",salary:"",duration:"",remote:true,parttime:true,weights:{fields:40,regions:25,types:15,degree:5,salary:5,duration:5,remote:5}},contacts:[],materials:[],tasks:[],version:1});
const day=(d=new Date())=>d.toISOString().slice(0,10);
const addDays=(d,n)=>{const a=new Date(d+"T12:00:00Z");a.setUTCDate(a.getUTCDate()+n);return day(a)};
const active=(j,t=day())=>["open","rolling"].includes(j.status)&&(!j.deadline||j.deadline>=t);
const effective=(j,t=day())=>j.deadline&&j.deadline<t&&["open","rolling"].includes(j.status)?"closed":j.status;
const split=x=>String(x||"").split(/[,，;\n]+/).map(s=>s.trim().toLowerCase()).filter(Boolean);
const match=(j,p)=>{const all=[j.title,j.description,...j.fields].join(" ").toLowerCase(),has=(s,v)=>split(s).some(x=>String(v||"").toLowerCase().includes(x));let reasons=[],total=0,got=0;const add=(k,v)=>{let w=Math.max(0,Math.min(100,Number(p.weights?.[k])||0));if(v===null||!w)return;total+=w;got+=w*(v?1:0);reasons.push(k+": "+(v?"✓":"–")+" ("+w+")")};if(has(p.exclude,all))return {score:0,reasons:["Excluded keyword"]};if(p.fields)add("fields",has(p.fields,all));if(p.regions)add("regions",has(p.regions,j.region));if(p.types)add("types",has(p.types,j.type));if(p.degree&&j.degree)add("degree",has(p.degree,j.degree));if(p.salary&&j.salary!==null)add("salary",j.salary>=Number(p.salary));if(p.duration&&j.duration_months!==null)add("duration",j.duration_months>=Number(p.duration));if(j.remote!==null)add("remote",p.remote?j.remote:!j.remote);if(!p.parttime&&j.work_type?.includes("part-time")&&!j.work_type?.includes("full-time")){total+=10;reasons.push("Part-time preference: –")};return {score:total?Math.round(100*got/total):null,reasons}};
const historyHas=(a,states)=>states.includes(a.status)||(a.history||[]).some(h=>states.includes(h.status));
const stats=(jobs,apps,t=day())=>{const a=Object.values(apps),sent=a.filter(x=>x.applied_at||historyHas(x,submittedStates)),responses=sent.filter(x=>x.reply_at||historyHas(x,responseStates)),offers=sent.filter(x=>historyHas(x,["offer"]));return {total:jobs.length,active:jobs.filter(j=>active(j,t)).length,new:jobs.filter(j=>j.first_seen===t).length,planned:a.filter(x=>["interested","preparing","draft"].includes(x.status)).length,sent:sent.length,waiting:a.filter(x=>["submitted","waiting"].includes(x.status)).length,interview:a.filter(x=>x.status==="interview").length,waitlist:a.filter(x=>x.status==="waitlist").length,offer:offers.length,rejected:a.filter(x=>x.status==="rejected").length,replyRate:sent.length?Math.round(100*responses.length/sent.length):null,successRate:sent.length?Math.round(100*offers.length/sent.length):null,replies:responses.length}};
const counts=xs=>Object.entries(xs.reduce((a,x)=>(a[x]=(a[x]||0)+1,a),Object.create(null))).sort((a,b)=>b[1]-a[1]);
const publicEventTypes=["deadline","priority-review","verify-deadline","verify-review"];
const events=(jobs,state,t=day(),n=30)=>{let last=addDays(t,n),rows=[];jobs.filter(j=>active(j,t)||j.status==="unverified").forEach(j=>{const uncertain=j.status==="unverified";const title=j.institution+" · "+j.title;if(j.deadline)rows.push({date:j.deadline,title,type:uncertain?"verify-deadline":"deadline",id:j.id});if(j.priority_review_date&&j.priority_review_date!==j.deadline&&(!j.deadline||j.deadline>=t))rows.push({date:j.priority_review_date,title,type:uncertain?"verify-review":"priority-review",id:j.id})});Object.entries(state.applications).forEach(([id,a])=>{for(const [key,type] of [["followup_at","follow-up"],["interview_at","interview"]])if(a[key])rows.push({date:a[key],title:jobs.find(j=>j.id===id)?.title||id,type,id})});state.tasks.filter(x=>!x.done).forEach(x=>rows.push({date:x.date,title:x.title,type:"task",id:x.id}));return rows.filter(x=>x.date&&x.date>=t&&x.date<=last).sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type)||a.id.localeCompare(b.id))};
const change=(old,patch,t=new Date().toISOString())=>{let a={...old,...patch};if(old.status!==a.status)a.history=[...(old.history||[]),{status:a.status,at:t}];return a};
const weeks=(jobs,apps,t=day())=>Array.from({length:8},(_,i)=>{const end=addDays(t,-7*(7-i)),start=addDays(end,-6),a=Object.values(apps),within=d=>d&&d>=start&&d<=end,by=d=>d&&d<=end;const sent=a.filter(x=>by(x.applied_at));return {week:start,new:jobs.filter(j=>within(j.first_seen)).length,applications:a.filter(x=>within(x.applied_at)).length,cumulative:sent.length,rate:sent.length?Math.round(100*sent.filter(x=>by(x.reply_at)).length/sent.length):null}});

// Private reviewed patch, not a full backup. No deletes or arbitrary keys.
const applyPatch=(state,patch,revision,jobs,t=new Date().toISOString())=>{
  if(!patch||patch.version!==1||patch.base_revision!==revision||!Array.isArray(patch.applications??[])||!Array.isArray(patch.tasks??[])||(!(patch.applications??[]).length&&!(patch.tasks??[]).length)||(patch.applications??[]).length>100||(patch.tasks??[]).length>100)throw Error("Invalid or stale patch revision");
  const next=JSON.parse(JSON.stringify(state)),seen=new Set(),allowed=new Set(["status","priority","applied_at","contact_at","followup_at","interview_at","reply_at","email_ref","material_status","notes","tags","result","referees"]);
  const dateKeys=new Set(["applied_at","contact_at","followup_at","interview_at","reply_at"]);
  for(const item of (patch.applications??[])){
    if(!item||typeof item.job_id!=="string"||!jobs.some(j=>j.id===item.job_id)||seen.has(item.job_id)||!item.changes||typeof item.changes!=="object"||Array.isArray(item.changes))throw Error("Unknown or duplicate job ID");
    seen.add(item.job_id);
    const old=next.applications[item.job_id]||{status:"unprocessed",priority:"P2",history:[]},changes=item.changes;
    for(const [k,v] of Object.entries(changes)){
      if(!allowed.has(k)||typeof v!=="string"||v.length>10000)throw Error("Unsupported patch field: "+k);
      if(dateKeys.has(k)&&v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))throw Error("Invalid date: "+k);
    }
    if("status"in changes&&!statuses.includes(changes.status))throw Error("Invalid application status");
    if("priority"in changes&&!["P0","P1","P2"].includes(changes.priority))throw Error("Invalid priority");
    if(changes.status&&changes.status!==old.status&&submittedStates.includes(changes.status)){
      if(typeof item.evidence!=="string"||!item.evidence.trim()||item.evidence.length>1000)throw Error("Submitted/replied statuses require a real evidence reference");
      if(!(changes.applied_at||old.applied_at))throw Error("Application date required");
      if(responseStates.includes(changes.status)&&!(changes.reply_at||old.reply_at))throw Error("Reply date required");
    }
    const updated=change(old,changes,t);
    if(item.evidence&&updated.history?.length>(old.history||[]).length)updated.history.at(-1).evidence=String(item.evidence).slice(0,1000);
    next.applications[item.job_id]=updated;
  }
  const taskIds=new Set();
  for(const task of (patch.tasks??[])){
    if(!task||Object.keys(task).some(k=>!["id","job_id","title","date"].includes(k))||typeof task.id!=="string"||!/^application-[a-z0-9-]{1,180}$/.test(task.id)||taskIds.has(task.id)||!jobs.some(j=>j.id===task.job_id)||typeof task.title!=="string"||!task.title.trim()||task.title.length>500||typeof task.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(task.date)||!Number.isFinite(Date.parse(task.date))||new Date(task.date).toISOString().slice(0,10)!==task.date)throw Error("Invalid application task");
    taskIds.add(task.id);
    const previous=next.tasks.find(x=>x.id===task.id);
    if(previous){if(previous.job_id!==task.job_id)throw Error("Task ID conflict");continue;}
    next.tasks.push({id:task.id,job_id:task.job_id,title:task.title,date:task.date,done:false});
  }
  return next;
};

// Cumulative, nested milestones. Later stages need not imply a specific interview or task.
const funnel=apps=>{const tracked=Object.values(apps),sent=tracked.filter(a=>a.applied_at||historyHas(a,submittedStates)),prepared=tracked.filter(a=>sent.includes(a)||historyHas(a,["preparing","draft"])),responded=sent.filter(a=>a.reply_at||historyHas(a,responseStates)),advanced=responded.filter(a=>historyHas(a,["task","interview","waitlist","offer"])),offers=advanced.filter(a=>historyHas(a,["offer"]));return [tracked.length,prepared.length,sent.length,responded.length,advanced.length,offers.length]};
const api={publicEventTypes,funnel,applyPatch,statuses,responseStates,submittedStates,initial,day,addDays,active,effective,match,stats,counts,events,change,weeks};if(typeof module!=="undefined")module.exports=api;else root.Core=api;
})(globalThis);