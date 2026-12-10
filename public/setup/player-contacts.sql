-- เมนู "ลอบติดต่อ": รายชื่อผู้ติดต่อของผู้เล่น ระดับสนิท คำพูดเปิด และเงื่อนไขของแต่ละชิ้น
alter table public.acquisition_channels add column if not exists greeting text;

create or replace function public.get_player_contacts(p_character_id integer)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  with known as (
    select c.id, c.npc_name, c.npc_role, c.access_reason, c.greeting, u.level
    from public.character_acquisition_channel_unlocks u
    join public.acquisition_channels c on c.id = u.acquisition_channel_id and c.active
    where u.character_id = p_character_id
  )
  select jsonb_build_object(
    'contacts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', k.id, 'name', k.npc_name, 'role', k.npc_role, 'offer', k.access_reason,
        'greeting', k.greeting, 'level', k.level,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', i.id, 'min_relationship', i.min_relationship,
            'success_percent', case when i.acquisition_requires_roll then i.acquisition_success_percent end))
          from public.items i
          where i.acquisition_channel_id = k.id and i.active and i.shop_available
        ), '[]'::jsonb)
      ) order by k.level desc, k.npc_name)
      from known k
    ), '[]'::jsonb),
    'unknown_count', (
      select count(*) from public.acquisition_channels c
      where c.active and not exists (select 1 from known k where k.id = c.id)
    )
  );
$$;
revoke all on function public.get_player_contacts(integer) from public;
grant execute on function public.get_player_contacts(integer) to anon, authenticated;

-- คำพูดเปิดของผู้ติดต่อ (แก้ได้ภายหลัง)
update public.acquisition_channels c set greeting = v.greeting, updated_at = now()
from (values
  ('fu-dehai', '“ระเบียบมีไว้ให้ทำตาม… หากท่านขอสิ่งที่ถูกที่ควร ข้าก็ไม่ขัด”'),
  ('tong-zhenyuan', '“พูดมาให้สั้น ยามเปลี่ยนเวรในอีกครู่เดียว”'),
  ('fu-yiren', '“ยาทุกขวดมีบัญชี… ท่านต้องการสิ่งใด และจะใช้กับผู้ใด”'),
  ('ding-wanqing', '“ข้าเป็นแค่หมอรอง แต่สิ่งที่ข้าเห็นมีมากกว่าที่คนคิด”'),
  ('su-yan', '“หอจดหมายเหตุเงียบนัก… ท่านมาหาข้าเพราะอยากรู้เรื่องใดหรือ”'),
  ('huo-sishan', '“ของดีมีราคา ของเถื่อนยิ่งมีราคา… ท่านจะเอาสิ่งใด”'),
  ('bi-jincai', '“คลังหลวงนับของทุกชิ้น เว้นแต่ชิ้นที่ข้าไม่ได้นับ”'),
  ('miao-zhen', '“อมิตาภพุทธ… ผู้มีทุกข์ย่อมหาทางมาถึงวัดเสมอ”'),
  ('ren-momo', '“ข้าอยู่ในวังนี้มานานกว่าท่านจะเกิด อย่าทำให้ข้าเสียเวลา”'),
  ('yu-laojiu', '“น้ำไหลไม่ถามว่าใครนั่งเรือ… ขอแค่จ่ายค่าข้ามให้ครบ”'),
  ('li-xuanzhao', '“ตัวอักษรแต่ละตัวมีน้ำหนัก ท่านอยากให้ข้าเขียนสิ่งใด”'),
  ('chi-sanniang', '“ห้องเครื่องวุ่นนัก มีอะไรก็ว่ามา ไฟจะได้ไม่ไหม้หม้อ”'),
  ('zhuo-yin', '“ฟ้ามีลิขิต แต่ลิขิตก็ซื้อขายได้… ท่านจะเอาสิ่งใด”'),
  ('liu-tiaoshan', '“ข้าเคยฆ่าคนมามากกว่าที่ท่านเคยเห็น จะเอาอะไรก็พูดตรง ๆ”'),
  ('luo-jing-supply-ledger', '“บัญชีรถเสบียงยาวนัก ของเล็ก ๆ หายไปชิ้นหนึ่งใครจะรู้”')
) as v(code, greeting)
where c.code = v.code and c.greeting is null;
