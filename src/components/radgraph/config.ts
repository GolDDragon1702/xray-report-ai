import { AlertTriangle, CheckCircle, HelpCircle } from "lucide-react";
import type { EntityType, RelationType } from "@/lib/radgraph";
import type { Assertion } from "@/lib/radiology-text";

export const entityTypeConfig: Record<EntityType, { label: string; labelShort: string; color: string; bgClass: string }> = {
  'ANAT-DP': {
    label: 'Anatomy (Definitely Present)',
    labelShort: 'Giải phẫu',
    color: '#3b82f6',
    bgClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  },
  'OBS-DP': {
    label: 'Observation (Definitely Present)',
    labelShort: 'Phát hiện (Có)',
    color: '#ef4444',
    bgClass: 'bg-red-500/15 text-red-400 border-red-500/30',
  },
  'OBS-DA': {
    label: 'Observation (Definitely Absent)',
    labelShort: 'Phát hiện (Không)',
    color: '#22c55e',
    bgClass: 'bg-green-500/15 text-green-400 border-green-500/30',
  },
  'OBS-U': {
    label: 'Observation (Uncertain)',
    labelShort: 'Phát hiện (Nghi ngờ)',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
};

export const attributeConfig: Record<Assertion, { label: string; icon: typeof CheckCircle; className: string }> = {
  present: { label: 'Có mặt', icon: AlertTriangle, className: 'text-red-400' },
  absent: { label: 'Không có', icon: CheckCircle, className: 'text-green-400' },
  uncertain: { label: 'Không chắc chắn', icon: HelpCircle, className: 'text-amber-400' },
};

export const relationConfig: Record<RelationType, { label: string; labelVi: string; color: string; dash?: string }> = {
  located_at: { label: 'located_at', labelVi: 'nằm tại', color: '#6366f1' },
  modify: { label: 'modify', labelVi: 'bổ nghĩa', color: '#8b5cf6', dash: '6,3' },
  suggestive_of: { label: 'suggestive_of', labelVi: 'gợi ý', color: '#ec4899', dash: '4,4' },
};

export const ENTITY_TYPES = Object.keys(entityTypeConfig) as EntityType[];
export const RELATION_TYPES = Object.keys(relationConfig) as RelationType[];
