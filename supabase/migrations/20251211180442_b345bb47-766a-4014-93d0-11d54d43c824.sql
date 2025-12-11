-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create table for X-Ray records
CREATE TABLE public.xray_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id TEXT NOT NULL,
  image_url TEXT NOT NULL,
  image_path TEXT,
  analysis_result JSONB,
  anatomical_region TEXT,
  severity TEXT,
  is_sample BOOLEAN DEFAULT false,
  source_dataset TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.xray_records ENABLE ROW LEVEL SECURITY;

-- Allow public read access to sample images
CREATE POLICY "Public can view sample xrays"
ON public.xray_records FOR SELECT
USING (is_sample = true);

-- Allow all users to manage non-sample xray records
CREATE POLICY "All users can manage xray records"
ON public.xray_records FOR ALL
USING (true)
WITH CHECK (true);

-- Create updated_at trigger
CREATE TRIGGER update_xray_records_updated_at
BEFORE UPDATE ON public.xray_records
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert sample X-Ray images from public datasets (IU Chest X-Ray references)
INSERT INTO public.xray_records (patient_id, image_url, anatomical_region, is_sample, source_dataset, analysis_result)
VALUES 
  ('SAMPLE-001', 'https://openi.nlm.nih.gov/imgs/512/1/1_IM-0001-3001.png', 'Chest', true, 'IU Chest X-Ray', 
   '{"findings": ["Bóng tim bình thường", "Phổi sáng đều hai bên", "Không có thâm nhiễm"], "conclusion": "X-Ray ngực bình thường", "recommendation": "Không cần theo dõi thêm", "severity": "normal"}'::jsonb),
  ('SAMPLE-002', 'https://openi.nlm.nih.gov/imgs/512/2/2_IM-0002-4001.png', 'Chest', true, 'IU Chest X-Ray',
   '{"findings": ["Có đám mờ ở thùy dưới phổi phải", "Tim không to", "Góc sườn hoành tự do"], "conclusion": "Nghi ngờ viêm phổi thùy dưới phải", "recommendation": "Đề nghị khám lâm sàng và xét nghiệm thêm", "severity": "moderate"}'::jsonb),
  ('SAMPLE-003', 'https://openi.nlm.nih.gov/imgs/512/3/3_IM-0003-1001.png', 'Chest', true, 'IU Chest X-Ray',
   '{"findings": ["Bóng tim hơi to", "Phổi sáng", "Cung động mạch chủ nổi"], "conclusion": "Tim to nhẹ, có thể do tăng huyết áp", "recommendation": "Theo dõi tim mạch định kỳ", "severity": "mild"}'::jsonb),
  ('SAMPLE-004', 'https://openi.nlm.nih.gov/imgs/512/4/4_IM-0004-1001.png', 'Chest', true, 'IU Chest X-Ray',
   '{"findings": ["Nốt đơn độc ở phổi trái", "Kích thước khoảng 1.5cm", "Bờ không đều"], "conclusion": "Nốt phổi đơn độc cần theo dõi", "recommendation": "Đề nghị CT ngực để đánh giá thêm", "severity": "moderate"}'::jsonb),
  ('SAMPLE-005', 'https://openi.nlm.nih.gov/imgs/512/5/5_IM-0005-1001.png', 'Chest', true, 'IU Chest X-Ray',
   '{"findings": ["Phổi sáng đều", "Tim bình thường", "Xương sườn nguyên vẹn"], "conclusion": "X-Ray ngực trong giới hạn bình thường", "recommendation": "Khám sức khỏe định kỳ", "severity": "normal"}'::jsonb);