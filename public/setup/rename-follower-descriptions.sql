-- เปลี่ยนคำนำหน้าคำอธิบายผู้ติดตาม (เช่น "นางกำนัลศรัทธา (21) …") ให้ตรงชื่อตามดอค · รันซ้ำได้
-- ผลลัพธ์ด้านล่างจะบอกจำนวนแถวที่ยังเป็นชื่อเก่า (ควรเป็น 0)
with names(old_prefix, new_prefix) as (values
  ('นางกำนัลช่างสังเกต', 'นางกำนัลฝ่ายจิปาถะ'),
  ('นางกำนัลช่างเย็บถัก', 'นางกำนัลฝ่ายเย็บปัก'),
  ('นางกำนัลศรัทธา', 'นางกำนัลฝ่ายพิธีการ'),
  ('ขันทีเด็กหูไว', 'ขันทีฝึกหัด'),
  ('ขันทีหนุ่มรู้หนังสือ', 'ขันทีฝ่ายหอจดหมายเหตุ'),
  ('คนครัวห้องเครื่อง', 'คนฝ่ายห้องเครื่อง'),
  ('ทหารยามสนิท', 'ทหารยามประจำการ')
), changed as (
  update public.follower_master f
  set description = n.new_prefix || substr(btrim(f.description), char_length(n.old_prefix) + 1)
  from names n
  where position(n.old_prefix in btrim(f.description)) = 1
  returning f.id
)
select (select count(*) from changed) as updated_rows,
  (select count(*) from public.follower_master f, names n
   where position(n.old_prefix in btrim(f.description)) = 1) as still_old_before_this_run;
