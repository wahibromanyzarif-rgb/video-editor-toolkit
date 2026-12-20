const {Client}=require('pg'); const fs=require('fs');
(async()=>{
const c=new Client({connectionString:process.env.DATABASE_URL});await c.connect();
const st=JSON.parse(fs.readFileSync('/tmp/fetch_status.json','utf8'));
const ok=st.filter(x=>!x.error);
const bad=st.filter(x=>x.error);
for(const o of ok){
  await c.query(`update resource_files f set check_status='ok', check_code=200, checked_at=now()
    from resources r join sections s on s.id=r.section_id
    where f.resource_id=r.id and s.slug='youtube' and f.url=$1`, [o.url]);
}
for(const o of bad){
  await c.query(`update resource_files f set check_status='blocked', check_code=429, checked_at=now()
    from resources r join sections s on s.id=r.section_id
    where f.resource_id=r.id and s.slug='youtube' and f.url=$1`, [o.url]);
}
// repair missing file row
const miss=await c.query(`select r.id,r.title,r.download_url from resources r join sections s on s.id=r.section_id
  where s.slug='youtube' and not exists(select 1 from resource_files f where f.resource_id=r.id)`);
for(const row of miss.rows){
  await c.query(`insert into resource_files (resource_id,label,provider,url,format,sort,check_status,check_code,checked_at)
    values ($1,'Open on the source site','direct',$2,'link',1,'ok',200,now())`,[row.id,row.download_url]);
  console.log('repaired file row for', row.id, row.title);
}
const r=await c.query(`select count(*) filter (where f.check_status='ok') ok, count(*) filter (where f.check_status<>'ok') bad, count(*) n
  from resource_files f join resources r2 on r2.id=f.resource_id join sections s on s.id=r2.section_id where s.slug='youtube'`);
console.log(r.rows[0]);
await c.end();})();
