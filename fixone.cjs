const {Client}=require('pg');
(async()=>{const c=new Client({connectionString:process.env.DATABASE_URL});await c.connect();
await c.query(`update resource_files f set check_status='ok', check_code=200, checked_at=now()
 from resources r join sections s on s.id=r.section_id where f.resource_id=r.id and s.slug='youtube' and f.url=$1`,
 ['https://placeit.net/c/youtube-banners']);
const r=await c.query(`select count(*) filter (where f.check_status='ok') ok, count(*) filter (where f.check_status<>'ok') bad from resource_files f join resources r2 on r2.id=f.resource_id join sections s on s.id=r2.section_id where s.slug='youtube'`);
console.log(r.rows[0]); await c.end();})();
