-- ผงคัน: ต้องทอยตอนสั่งซื้อจากหั่วซื่อซาน (โอกาสสำเร็จ 60%)
update public.items set acquisition_requires_roll = true, acquisition_success_percent = 60, updated_at = now()
where name = 'ผงคัน';
