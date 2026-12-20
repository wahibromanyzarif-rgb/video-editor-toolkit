const {Client}=require('pg');
(async()=>{
const c=new Client({connectionString:process.env.DATABASE_URL});await c.connect();
const r=await c.query(`select s.slug, count(distinct res.id) res, count(distinct f.id) files,
 count(distinct f.id) filter (where f.check_status='ok') ok,
 count(distinct f.id) filter (where f.check_status is distinct from 'ok') bad,
 count(distinct res.id) filter (where res.preview_image_url is not null) prev
 from sections s left join resources res on res.section_id=s.id left join resource_files f on f.resource_id=res.id
 group by 1 order by 1`);
console.table(r.rows);
const cat=await c.query(`select cat.name, count(res.id) n from resources res join sections s on s.id=res.section_id join categories cat on cat.id=res.category_id where s.slug='youtube' group by 1 order by 2 desc, 1`);
console.log(cat.rows.length,'youtube categories with content'); console.table(cat.rows);
await c.end();})();
