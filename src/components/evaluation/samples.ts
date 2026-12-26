export interface ReportPair {
  dataset: string;
  groundTruth: string;
  generatedReport: string;
}

/**
 * Demonstration pairs. The generated reports were written by hand, so their score
 * shows how the metric behaves and says nothing about the X-ray model.
 */
export const EVALUATION_SAMPLES: ReportPair[] = [
  {
    dataset: "IU X-Ray",
    groundTruth: "The heart size is normal. The lungs are clear bilaterally. No pleural effusion or pneumothorax. The mediastinal contours are within normal limits.",
    generatedReport: "Kích thước tim bình thường. Hai trường phổi sáng, không có tổn thương. Không tràn dịch màng phổi hay tràn khí màng phổi. Trung thất trong giới hạn bình thường."
  },
  {
    dataset: "IU X-Ray",
    groundTruth: "There is mild cardiomegaly. Bilateral pulmonary opacities are seen, more prominent in the lower lobes. Small bilateral pleural effusions are present.",
    generatedReport: "Tim to nhẹ. Có đám mờ ở hai phổi, rõ hơn ở thùy dưới. Tràn dịch màng phổi hai bên lượng ít."
  },
  {
    dataset: "MIMIC-CXR",
    groundTruth: "PA and lateral views of the chest. The cardiac silhouette is enlarged. There is vascular congestion. Bilateral pleural effusions are noted, left greater than right. Patchy opacity at the left base likely represents atelectasis.",
    generatedReport: "Phim X-quang ngực thẳng và nghiêng. Bóng tim to. Có sung huyết mạch phổi. Tràn dịch màng phổi hai bên, bên trái nhiều hơn bên phải. Đám mờ dạng đốm ở đáy phổi trái có thể là xẹp phổi."
  },
  {
    dataset: "MIMIC-CXR",
    groundTruth: "Single frontal view of the chest. The lungs are hyperinflated consistent with COPD. No focal consolidation. No pneumothorax. The cardiomediastinal silhouette is within normal limits.",
    generatedReport: "Phim X-quang ngực thẳng. Hai phổi căng giãn phù hợp với COPD. Không có đông đặc khu trú. Không tràn khí màng phổi. Bóng tim và trung thất trong giới hạn bình thường."
  },
  {
    dataset: "MIMIC-CXR",
    groundTruth: "Endotracheal tube is in satisfactory position. Nasogastric tube tip is in the stomach. Right internal jugular central venous catheter tip is at the cavoatrial junction. Moderate bilateral pleural effusions with adjacent atelectasis.",
    generatedReport: "Ống nội khí quản ở vị trí tốt. Đầu ống thông dạ dày nằm trong dạ dày. Đầu catheter tĩnh mạch trung tâm cảnh trong phải ở vùng nối tĩnh mạch chủ-nhĩ. Tràn dịch màng phổi hai bên mức độ vừa kèm xẹp phổi lân cận."
  }
];
