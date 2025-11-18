// components/TaskStatusBadge.jsx - Task Status Badge Component

import React from 'react';
import { CheckCircle, Clock, PlayCircle, XCircle, Eye, AlertCircle } from 'lucide-react';

const TaskStatusBadge = ({ status, size = 'md', showIcon = true }) => {
  const statusConfig = {
    'pending': {
      label: 'Pending',
      bgColor: 'bg-gray-100',
      textColor: 'text-gray-700',
      borderColor: 'border-gray-300',
      icon: Clock
    },
    'in-progress': {
      label: 'In Progress',
      bgColor: 'bg-blue-100',
      textColor: 'text-blue-700',
      borderColor: 'border-blue-300',
      icon: PlayCircle
    },
    'completed': {
      label: 'Completed',
      bgColor: 'bg-green-100',
      textColor: 'text-green-700',
      borderColor: 'border-green-300',
      icon: CheckCircle
    },
    'cancelled': {
      label: 'Cancelled',
      bgColor: 'bg-red-100',
      textColor: 'text-red-700',
      borderColor: 'border-red-300',
      icon: XCircle
    },
    'on-hold-doubt': {
      label: 'On Hold – Doubt Raised',
      bgColor: 'bg-purple-100',
      textColor: 'text-purple-700',
      borderColor: 'border-purple-300',
      icon: AlertCircle
    },
    'doubt-answered': {
      label: 'Doubt Answered',
      bgColor: 'bg-teal-100',
      textColor: 'text-teal-700',
      borderColor: 'border-teal-300',
      icon: CheckCircle
    },
    'submitted': {
      label: 'Submitted',
      bgColor: 'bg-yellow-100',
      textColor: 'text-yellow-700',
      borderColor: 'border-yellow-300',
      icon: Clock
    },
    'under-review': {
      label: 'Under Review',
      bgColor: 'bg-blue-100',
      textColor: 'text-blue-700',
      borderColor: 'border-blue-300',
      icon: Eye
    },
    'approved': {
      label: 'Approved',
      bgColor: 'bg-green-100',
      textColor: 'text-green-700',
      borderColor: 'border-green-300',
      icon: CheckCircle
    },
    'revision-required': {
      label: 'Revision Required',
      bgColor: 'bg-orange-100',
      textColor: 'text-orange-700',
      borderColor: 'border-orange-300',
      icon: AlertCircle
    },
    'initially-approved': {
      label: 'Under TL Review',
      bgColor: 'bg-blue-100',
      textColor: 'text-blue-700',
      borderColor: 'border-blue-300',
      icon: Eye
    },
    'team-leader-review': {
      label: 'Under TL Review',
      bgColor: 'bg-blue-100',
      textColor: 'text-blue-700',
      borderColor: 'border-blue-300',
      icon: Eye
    },
    'finally-approved': {
      label: 'Finally Approved / Completed',
      bgColor: 'bg-green-100',
      textColor: 'text-green-700',
      borderColor: 'border-green-300',
      icon: CheckCircle
    }
  };

  const sizeConfig = {
    'sm': {
      padding: 'px-2 py-0.5',
      fontSize: 'text-xs',
      iconSize: 12
    },
    'md': {
      padding: 'px-3 py-1',
      fontSize: 'text-xs',
      iconSize: 14
    },
    'lg': {
      padding: 'px-4 py-1.5',
      fontSize: 'text-sm',
      iconSize: 16
    }
  };

  const config = statusConfig[status] || statusConfig['pending'];
  const sizeStyle = sizeConfig[size];
  const Icon = config.icon;

  // Special handling for "Under TL Review" - make it match the inline span style (no border, no icon, same padding)
  const isUnderTLReview = status === 'initially-approved' || status === 'team-leader-review';
  
  // Use same padding as inline span (px-3 py-1) for "Under TL Review" to match workflow status badge
  const paddingClass = isUnderTLReview ? 'px-3 py-1' : sizeStyle.padding;
  const fontWeightClass = isUnderTLReview ? 'font-semibold' : 'font-medium';
  
  return (
    <span className={`
      inline-flex items-center gap-1.5 
      ${config.bgColor} 
      ${config.textColor} 
      ${paddingClass} 
      ${sizeStyle.fontSize}
      rounded-full 
      ${fontWeightClass} 
      ${isUnderTLReview ? '' : `border ${config.borderColor}`}
    `}>
      {showIcon && !isUnderTLReview && <Icon size={sizeStyle.iconSize} />}
      {config.label}
    </span>
  );
};

export default TaskStatusBadge;