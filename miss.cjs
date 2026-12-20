const {Client}=require('pg');
(async()=>{const c=new Client({connectionString:process.env.DATABASE_URL});await c.connect();
const r=await c.query(`select res.id,res.title,res.download_url from resources res join sections s on s.id=res.section_id where s.slug='youtube' and not exists (select 1 from resource_files f where f.resource_id=res.id)`);
console.log(JSON.stringify(r.rows,null,1));await c.end();})();
