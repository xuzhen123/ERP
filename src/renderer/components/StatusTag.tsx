import { Tag } from 'antd';
import type { AttendanceStatus, RequestStatus } from '../types';

const attendanceColors: Record<AttendanceStatus, string> = {
  正常: 'success',
  迟到: 'warning',
  早退: 'orange',
  缺卡: 'error',
  异常: 'error',
  休息日: 'default',
  旷工: 'error'
};

const requestColors: Record<RequestStatus, string> = {
  待审批: 'processing',
  已通过: 'success',
  已拒绝: 'error',
  已撤回: 'default'
};

export const StatusTag = ({ value }: { value: AttendanceStatus | RequestStatus }) => (
  <Tag color={{ ...attendanceColors, ...requestColors }[value]}>{value}</Tag>
);
