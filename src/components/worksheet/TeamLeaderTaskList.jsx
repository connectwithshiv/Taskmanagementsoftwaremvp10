import React, { useState, useEffect } from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import TaskService from '../../services/taskService';
import TeamLeaderReviewModal from '../task/TeamLeaderReviewModal';
import TaskStatusBadge from '../task/TaskStatusBadge';
import { UserIdResolver } from '../user/UserIdResolver';
import getWorkflowStatusForRole from '../../utils/workflowStatusHelper';
import { validateTeamLeaderVisibility } from '../../utils/workflowStageValidator';

// Doubt management imports
import DoubtService, { DOUBT_STATUS } from '../../services/doubtService';
import AnswerDoubtModal from '../doubt/AnswerDoubtModal';

// Import UserDependencyService to check stage assignments
import UserDependencyService from '../../services/userDependencyService';

const TeamLeaderTaskList = ({ 
  currentTeamLeader, 
  categories = [], 
  isDarkMode = false 
}) => {
  const [tasks, setTasks] = useState([]);
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [doubtThreadsByTask, setDoubtThreadsByTask] = useState({});
  const [showAnswerModal, setShowAnswerModal] = useState(false);
  const [activeDoubtThread, setActiveDoubtThread] = useState(null);
  const [activeDoubtTask, setActiveDoubtTask] = useState(null);

  // Load tasks assigned to this team leader
  const loadTeamLeaderTasks = () => {
    setLoading(true);
    try {
      const allTasks = TaskService.getAllTasks();
      
      // Use UserIdResolver to get canonical ID (handles all ID formats)
      const teamLeaderId = UserIdResolver.getUserId(currentTeamLeader);
      
      console.log('🔍 TL Loading tasks:', {
        teamLeaderName: currentTeamLeader.username || currentTeamLeader.name,
        teamLeaderId: teamLeaderId,
        totalTasks: allTasks.length
      });
      
      // NEW APPROACH: Show tasks for ALL stages where team leader was assigned
      // This creates separate task entries for each stage, so team leader can see all their stages
      const myTasks = [];
      
      allTasks.forEach(task => {
        if (!task.workflowId || !task.userDependencyId) {
          // Non-workflow task - use old logic
        const validation = validateTeamLeaderVisibility(task, teamLeaderId);
        if (validation.shouldSee) {
            myTasks.push({
              ...task,
              _stageView: 'current', // Mark as current stage view
              _stageNumber: null
            });
          }
          return;
        }
        
        // For workflow tasks, check ALL stages where this team leader was assigned
        try {
          if (!UserDependencyService) {
            console.error('❌ UserDependencyService is not available');
            return;
          }
          
          const dependency = UserDependencyService.getUserDependencyById(task.userDependencyId);
          if (!dependency || !dependency.stageAssignments) {
            console.log('⚠️ No dependency or stageAssignments for task:', {
              taskId: task.id,
              taskTitle: task.title,
              userDependencyId: task.userDependencyId,
              hasDependency: !!dependency,
              hasStageAssignments: !!dependency?.stageAssignments,
              serviceAvailable: !!UserDependencyService
            });
            return;
        }
        
          console.log('🔍 Processing task for team leader:', {
            taskId: task.id,
            taskTitle: task.title,
            currentStage: task.currentStage,
            status: task.status,
            totalStages: dependency.stageAssignments.length,
            stageAssignments: dependency.stageAssignments.map(s => ({
              stageOrder: s.stageOrder,
              teamLeaderId: s.teamLeaderId,
              teamLeaderIdType: typeof s.teamLeaderId
            }))
          });
          
          // Check each stage assignment to see if this team leader was assigned
          dependency.stageAssignments.forEach(stageAssignment => {
            const stageTLId = String(stageAssignment.teamLeaderId || '').trim();
            const stageOrder = stageAssignment.stageOrder;
            const teamLeaderIdStr = String(teamLeaderId);
            
            console.log('🔍 Checking stage assignment:', {
              taskId: task.id,
              stageOrder: stageOrder,
              stageTLId: stageTLId,
              teamLeaderIdStr: teamLeaderIdStr,
              matches: stageTLId === teamLeaderIdStr,
              stageTLIdType: typeof stageAssignment.teamLeaderId
            });
            
            if (stageTLId === teamLeaderIdStr && stageTLId !== '') {
              // Team leader was assigned to this stage
              const taskCurrentStage = Number(task.currentStage) || 0;
              const stageOrderNum = Number(stageOrder) || 0;
              const isCurrentStage = taskCurrentStage === stageOrderNum;
              
              // Check if this stage is completed based on stageHistory
              // CRITICAL: When task is reopened, currentStage might be reset
              // So we need to check stageHistory status to determine if a stage is completed
              const stageHistoryForThisStage = task.stageHistory?.find(h => Number(h.stageOrder) === stageOrderNum);
              const isCompletedInHistory = stageHistoryForThisStage?.status === 'stage-completed';
              
              // A stage is completed if:
              // 1. It has 'stage-completed' status in history (most reliable)
              // 2. OR stageOrder < currentStage AND task is not reopened
              const isCompletedStage = isCompletedInHistory || 
                                      (stageOrderNum < taskCurrentStage && !task.isReopened);
              
              // A stage is future if it's greater than currentStage AND not completed in history
              const isFutureStage = stageOrderNum > taskCurrentStage && !isCompletedInHistory;
              
              console.log('🔍 Stage evaluation:', {
                taskId: task.id,
                taskTitle: task.title,
                stageOrder: stageOrderNum,
                taskCurrentStage: taskCurrentStage,
                isCurrentStage: isCurrentStage,
                isCompletedStage: isCompletedStage,
                isFutureStage: isFutureStage
              });
              
              // Check if team leader already approved this stage (from stageHistory)
              const stageHistory = task.stageHistory?.find(h => Number(h.stageOrder) === stageOrderNum);
              const hasTeamLeaderInHistory = stageHistory?.teamLeaderId && 
                                            String(stageHistory.teamLeaderId) === teamLeaderIdStr;
              
              // Check if this stage was completed (either in history or by stage comparison)
              const isStageCompletedInHistory = stageHistory?.status === 'stage-completed';
              const isStageCompleted = hasTeamLeaderInHistory && isStageCompletedInHistory;
              
              // CRITICAL: Always show completed stages if team leader was assigned to them
              // A stage is completed if:
              // 1. stageOrder < currentStage (stage has been passed - most reliable indicator)
              // 2. OR stageHistory exists for this stage (even if status isn't 'stage-completed', 
              //    it means the stage was processed)
              // 3. OR stageHistory explicitly shows it as completed
              // 4. OR there's a later stage in history (meaning this stage was completed to reach the next one)
              // 5. OR if task was reopened, check if this stage should have been completed before
              // 
              // Important: Even if currentStage was reset (e.g., due to reopen), 
              // if stageHistory exists for a later stage, earlier stages should still show as completed
              const hasStageHistoryEntry = !!stageHistory;
              const isStageInHistoryCompleted = stageHistory?.status === 'stage-completed';
              const isStageReopened = stageHistory?.status === 'reopened';
              
              // Check if there's any stage history entry with higher stageOrder (indicates this stage was completed)
              // This is critical for reopened tasks where currentStage was reset
              const hasLaterStageInHistory = task.stageHistory?.some(h => {
                const hStageOrder = Number(h.stageOrder) || 0;
                return hStageOrder > stageOrderNum;
              });
              
              // Check if task was reopened (has isReopened flag or reopenedAt)
              // Also check if any stage history has 'reopened' status (indicates task was reopened before)
              const taskWasReopened = task.isReopened || task.reopenedAt || 
                                     task.stageHistory?.some(h => h.status === 'reopened');
              const keepAllStagesVisible = Boolean(taskWasReopened);
              
              // If task was reopened and we're checking a stage that's assigned to this team leader,
              // and there's history for an earlier stage, this stage might have been completed before
              // Check if there's any stage history entry before this stage (regardless of status)
              // Status could be 'stage-completed', 'approved', 'reopened', etc. - all indicate the stage was processed
              const hasEarlierStageInHistory = task.stageHistory?.some(h => {
                const hStageOrder = Number(h.stageOrder) || 0;
                return hStageOrder < stageOrderNum;
              });
              
              // Also check if there are any stages after this one in the dependency (meaning this stage exists)
              // This helps when a stage hasn't been reached yet but the team leader is assigned to it
              const totalStages = dependency?.stageAssignments?.length || 0;
              const stageExists = stageOrderNum <= totalStages;
              
              // Check if there's ANY history (indicating the task progressed)
              const hasAnyHistory = task.stageHistory && task.stageHistory.length > 0;
              
              // CRITICAL: Only show future stages if they have been explicitly completed before
              // Don't show future stages just because earlier stages have history
              // A future stage should only show if:
              // 1. It has its own history entry with 'stage-completed' status (meaning it was completed before)
              // 2. AND task was reopened (meaning we're going back to an earlier stage)
              // This prevents showing unassigned future stages that haven't been reached yet
              const shouldShowFutureStageAfterReopen = isFutureStage && 
                                                      hasStageHistoryEntry &&
                                                      isStageInHistoryCompleted &&
                                                      taskWasReopened &&
                                                      stageExists;
              
              // A stage should be considered completed if:
              // - It's before current stage (normal case - most reliable indicator)
              // - OR it has stage history with 'stage-completed' status (explicitly marked as completed)
              // - OR there's a later stage in history (meaning this stage was completed to reach the next one)
              // - OR this stage has its own history entry AND it's not the current stage AND not a future stage
              // - OR team leader was in history for this stage (indicates they were involved) AND it's not current/future
              // DO NOT show future stages just because earlier stages have history - only show if THIS stage has history
              const shouldShowCompletedStage = isCompletedStage || 
                                              isStageInHistoryCompleted || 
                                              hasLaterStageInHistory ||
                                              (hasStageHistoryEntry && !isCurrentStage && !isFutureStage) ||
                                              (hasTeamLeaderInHistory && hasStageHistoryEntry && !isCurrentStage && !isFutureStage);
              
              // Determine if this stage should appear as a pending (locked) stage
              const shouldShowPendingStage = isFutureStage && stageExists;
              
              // For current stage: show if actionable or monitoring
              const actionableStatuses = ['team-leader-review', 'initially-approved', 'on-hold-doubt'];
              const monitoringStatuses = ['pending', 'submitted', 'under-review', 'revision-required', 'doubt-answered'];
              const isActionable = isCurrentStage && actionableStatuses.includes(task.status);
              const isMonitoring = isCurrentStage && monitoringStatuses.includes(task.status);
              const isReviewed = isCurrentStage && (task.status === 'finally-approved' || task.status === 'completed');
              
              // Show if:
              // 1. Current stage and actionable/monitoring/reviewed
              // 2. Completed stage (before current stage OR has 'stage-completed' history)
              // 3. Pending stage assigned to this team leader (future stage awaiting unlock)
              const shouldShow = keepAllStagesVisible
                ? true
                : isCurrentStage
                  ? (isActionable || isMonitoring || isReviewed)
                  : (shouldShowCompletedStage || shouldShowPendingStage);
              
              if (shouldShow) {
                const isCompletedStageView = !isCurrentStage && (
                  isCompletedStage || 
                  shouldShowCompletedStage || 
                  (shouldShowFutureStageAfterReopen && hasStageHistoryEntry && isStageInHistoryCompleted)
                );
                const isPendingStageView = !isCurrentStage && !isCompletedStageView;
                const stageView = isCurrentStage ? 'current' : (isCompletedStageView ? 'completed' : 'pending');
                const isStageReopened = stageHistory?.status === 'reopened';
                const displayStatus = stageView === 'completed'
                  ? (isStageReopened ? 'reopened' : 'stage-completed')
                  : (stageView === 'pending' ? 'stage-pending' : task.status);
                 
                 const stageTaskView = {
                   ...task,
                   _stageView: stageView,
                   _stageNumber: stageOrder,
                   _stageAssignment: stageAssignment,
                   _displayStatus: displayStatus,
                   // Store original stage info for display
                   _stageDoer: stageAssignment.userName,
                   _stageChecker: stageAssignment.checkerName,
                   _stageCategory: stageAssignment.categoryName || task.categoryPath,
                   // Preserve stage history info for this specific stage
                   _stageHistory: stageHistory,
                   // Store if THIS specific stage is reopened (not task-level)
                   _isThisStageReopened: isStageReopened,
                   _isStagePending: stageView === 'pending'
                 };
                 
                 myTasks.push(stageTaskView);
                 
                 console.log('✅ Team Leader SHOULD SEE task for stage:', {
                   taskTitle: task.title,
                   taskId: task.id,
                   stageOrder: stageOrderNum,
                   taskCurrentStage: taskCurrentStage,
                   isCurrentStage: isCurrentStage,
                   isCompletedStage: isCompletedStage,
                   isFutureStage: isFutureStage,
                   isCompletedStageView: isCompletedStageView,
                   isPendingStageView: isPendingStageView,
                   isStageCompleted: isStageCompleted,
                   hasTeamLeaderInHistory: hasTeamLeaderInHistory,
                   stageHistoryExists: !!stageHistory,
                   stageHistoryStatus: stageHistory?.status,
                   stageHistoryTeamLeaderId: stageHistory?.teamLeaderId,
                   status: task.status,
                   displayStatus: stageTaskView._displayStatus,
                   isActionable: isActionable,
                   isMonitoring: isMonitoring,
                   isReviewed: isReviewed,
                   shouldShowCompletedStage: shouldShowCompletedStage,
                   shouldShowPendingStage: shouldShowPendingStage,
                   shouldShow: shouldShow
                 });
               } else {
                 const reason = isFutureStage 
                   ? (shouldShowFutureStageAfterReopen ? 'Future stage - was completed before and task reopened' : 'Future stage - not reached yet and not completed before')
                   : 'Conditions not met';
                
                console.log('❌ Team Leader should NOT see task for stage (conditions not met):', {
                  taskTitle: task.title,
                  taskId: task.id,
                  stageOrder: stageOrderNum,
                  taskCurrentStage: taskCurrentStage,
                  isCurrentStage: isCurrentStage,
                  isCompletedStage: isCompletedStage,
                  isFutureStage: isFutureStage,
                  status: task.status,
                  isActionable: isActionable,
                  isMonitoring: isMonitoring,
                  isReviewed: isReviewed,
                  isStageCompleted: isStageCompleted,
                  hasTeamLeaderInHistory: hasTeamLeaderInHistory,
                  stageHistoryExists: !!stageHistory,
                  hasStageHistoryEntry: hasStageHistoryEntry,
                  hasLaterStageInHistory: hasLaterStageInHistory,
                  isStageInHistoryCompleted: isStageInHistoryCompleted,
                  taskWasReopened: taskWasReopened,
                  hasEarlierStageInHistory: hasEarlierStageInHistory,
                  hasAnyHistory: hasAnyHistory,
                  stageExists: stageExists,
                  totalStages: totalStages,
                  shouldShowFutureStageAfterReopen: shouldShowFutureStageAfterReopen,
                  allStageHistory: task.stageHistory?.map(h => ({
                    stageOrder: h.stageOrder,
                    status: h.status,
                    teamLeaderId: h.teamLeaderId
                  })),
                  shouldShowCompletedStage: shouldShowCompletedStage,
                  shouldShow: shouldShow,
                  reason: reason
                });
              }
            }
          });
        } catch (error) {
          console.error('❌ Error processing task for team leader:', error, task);
        }
      });

      // IMPORTANT: Keep all stage views - each stage should be shown separately
      // Each stage (1, 2, 3, etc.) should appear as a separate task entry
      // Only remove true duplicates (same task + same stage number + same view type)
      const getStagePriority = (taskView) => {
        if (!taskView) return -1;
        if (taskView._isThisStageReopened || taskView.isReopened || taskView._displayStatus === 'reopened') {
          return 4;
        }
        switch (taskView._stageView) {
          case 'current':
            return 3;
          case 'pending':
            return 2;
          case 'completed':
            return 1;
          default:
            return 0;
        }
      };
      
      const uniqueStageTasks = [];
      const seenStageKeys = new Set();
      
      myTasks.forEach(taskView => {
        // Create a unique key for task + stage combination
        // This ensures Stage 1, Stage 2, Stage 3 all appear separately
        const stageKey = `${taskView.id}_stage_${taskView._stageNumber || 'default'}`;
        
        if (!seenStageKeys.has(stageKey)) {
          seenStageKeys.add(stageKey);
          uniqueStageTasks.push(taskView);
        } else {
          const existingIndex = uniqueStageTasks.findIndex(t => 
            `${t.id}_stage_${t._stageNumber || 'default'}` === stageKey
          );
          
          if (existingIndex !== -1) {
            const existing = uniqueStageTasks[existingIndex];
            const newPriority = getStagePriority(taskView);
            const existingPriority = getStagePriority(existing);
            
            if (newPriority > existingPriority) {
              uniqueStageTasks[existingIndex] = taskView;
            } else if (newPriority === existingPriority) {
              // If same priority, prefer the more recently updated task view (based on updatedAt)
              const existingUpdated = new Date(existing.updatedAt || existing.completedDate || 0).getTime();
              const newUpdated = new Date(taskView.updatedAt || taskView.completedDate || 0).getTime();
              if (newUpdated >= existingUpdated) {
                uniqueStageTasks[existingIndex] = taskView;
              }
            }
          }
        }
      });

      // Collect doubt threads so current stage can surface answer controls
      try {
        const threadsObject = DoubtService?.getThreads?.() || {};
        const threadMap = {};
        Object.values(threadsObject).forEach(thread => {
          if (!thread || !thread.taskId) return;
          if (!threadMap[thread.taskId]) {
            threadMap[thread.taskId] = [];
          }
          threadMap[thread.taskId].push(thread);
        });
        Object.keys(threadMap).forEach(taskId => {
          threadMap[taskId] = threadMap[taskId]
            .slice()
            .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
        });
        setDoubtThreadsByTask(threadMap);
      } catch (err) {
        console.warn('Unable to load doubt threads:', err);
        setDoubtThreadsByTask({});
      }
       
      setTasks(uniqueStageTasks);
      console.log(`📋 Loaded ${uniqueStageTasks.length} stage-specific task views for team leader (from ${myTasks.length} total stage views)`, {
        stageBreakdown: uniqueStageTasks.map(t => ({
          taskId: t.id,
          taskTitle: t.title,
          stage: t._stageNumber,
          view: t._stageView,
          displayStatus: t._displayStatus
        }))
      });
    } catch (error) {
      console.error('Error loading tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeamLeaderTasks();
    
    // Listen for task updates
    const handleTaskUpdate = () => {
      loadTeamLeaderTasks();
    };
    
    window.addEventListener('tasksUpdated', handleTaskUpdate);
    window.addEventListener('doubtsUpdated', handleTaskUpdate);
    return () => {
      window.removeEventListener('tasksUpdated', handleTaskUpdate);
      window.removeEventListener('doubtsUpdated', handleTaskUpdate);
    };
  }, [currentTeamLeader]);

  // Apply filters
  useEffect(() => {
    let result = [...tasks];

    // Filter by category
    if (selectedCategoryId !== 'all') {
      result = result.filter(t => t.categoryId === selectedCategoryId);
    }

    // Filter by status
    if (filterStatus !== 'all') {
      result = result.filter(t => {
        // For completed stages, check _displayStatus
        if (filterStatus === 'stage-completed') {
          return t._displayStatus === 'stage-completed' || t._stageView === 'completed';
        }
        // For other statuses, check both status and _displayStatus
        return t.status === filterStatus || t._displayStatus === filterStatus;
      });
    }

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(t =>
        t.title.toLowerCase().includes(term) ||
        t.description?.toLowerCase().includes(term) ||
        t.assignedToName?.toLowerCase().includes(term) ||
        t.checkerName?.toLowerCase().includes(term)
      );
    }

    setFilteredTasks(result);
  }, [tasks, filterStatus, searchTerm, selectedCategoryId]);

  // Handle review task
  const handleReviewTask = (task) => {
    setSelectedTask(task);
    setShowReviewModal(true);
  };

  // Handle approve task
  const handleApproveTask = async (feedback, approvedChecklistItems, reopenNextStage) => {
    try {
      const result = await TaskService.teamLeaderApprove(
        selectedTask.id,
        currentTeamLeader.id || currentTeamLeader.user_id,
        feedback,
        approvedChecklistItems,
        reopenNextStage
      );
      
      if (result.success) {
        alert('✅ Task finally approved successfully!');
        loadTeamLeaderTasks();
        setShowReviewModal(false);
        setSelectedTask(null);
      } else {
        alert(`Error: ${result.message}`);
      }
    } catch (error) {
      console.error('Error approving task:', error);
      alert('Error approving task');
    }
  };

  // Handle require correction
  const handleRequireCorrection = async (feedback, corrections) => {
    try {
      const result = await TaskService.teamLeaderRequireCorrection(
        selectedTask.id,
        currentTeamLeader.id || currentTeamLeader.user_id,
        feedback,
        corrections
      );
      
      if (result.success) {
        alert('✅ Corrections requested successfully!');
        loadTeamLeaderTasks();
        setShowReviewModal(false);
        setSelectedTask(null);
      } else {
        alert(`Error: ${result.message}`);
      }
    } catch (error) {
      console.error('Error requiring correction:', error);
      alert('Error requiring correction');
    }
  };

  // Handle reopen task
  const handleReopenTask = async (task) => {
    // Get the specific stage number to reopen from the task view
    // Each task view has a _stageNumber property indicating which stage it represents
    const stageToReopen = task._stageNumber;
    
    if (!stageToReopen && task.workflowId && task.userDependencyId) {
      console.error('❌ Cannot determine stage to reopen:', {
        taskId: task.id,
        taskTitle: task.title,
        hasStageNumber: !!task._stageNumber,
        stageNumber: task._stageNumber
      });
      alert('Error: Cannot determine which stage to reopen. Please refresh and try again.');
      return;
    }
    
    // Check if another task from the same workflow is already reopened
    const allTasks = TaskService.getAllTasks();
    const otherReopenedTask = allTasks.find(t => 
      t.id !== task.id && // Different task
      t.userDependencyId && task.userDependencyId && // Both have dependency
      t.userDependencyId === task.userDependencyId && // Same dependency chain
      (t.isReopened || t.reopenedAt) // Already reopened
    );
    
    if (otherReopenedTask) {
      alert(`⚠️ Cannot reopen this task. Another task from the same workflow chain is already reopened. Please complete or close the currently reopened task first.`);
      return;
    }
    
    const stageText = stageToReopen ? `Stage ${stageToReopen}` : 'this task';
    if (!window.confirm(`Are you sure you want to reopen ${stageText}? This will allow you to review it again. Note: Only one task per workflow can be reopened at a time.`)) {
      return;
    }

    try {
      const result = await TaskService.teamLeaderReopen(
        task.id,
        currentTeamLeader.id || currentTeamLeader.user_id,
        stageToReopen // Pass the specific stage number to reopen
      );
      
      if (result.success) {
        alert(`✅ ${stageText} reopened successfully!`);
        loadTeamLeaderTasks();
        // Open review modal for the reopened task
        setSelectedTask(result.task);
        setShowReviewModal(true);
      } else {
        alert(`Error: ${result.message}`);
      }
    } catch (error) {
      console.error('Error reopening task:', error);
      alert('Error reopening task');
    }
  };

  const handleAnswerDoubt = (task, threadOverride = null) => {
    const threads = doubtThreadsByTask[task.id] || [];
    const targetThread = threadOverride
      || threads.find(thread => thread.status === DOUBT_STATUS.OPEN)
      || threads[0];

    if (!targetThread) {
      alert('No doubts found for this task.');
      return;
    }

    setActiveDoubtTask(task);
    setActiveDoubtThread(targetThread);
    setShowAnswerModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className={`p-6 rounded-xl ${isDarkMode ? 'bg-slate-800' : 'bg-white'} border ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search */}
          <div>
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full px-4 py-2 rounded-lg border ${isDarkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`}
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className={`w-full px-4 py-2 rounded-lg border ${isDarkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`}
            >
              <option value="all">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className={`w-full px-4 py-2 rounded-lg border ${isDarkMode ? 'bg-slate-700 border-slate-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`}
            >
              <option value="all">All Statuses</option>
              <option value="team-leader-review">Awaiting My Review</option>
              <option value="initially-approved">Initially Approved</option>
              <option value="on-hold-doubt">Doubt Raised</option>
              <option value="doubt-answered">Doubt Answered</option>
              <option value="revision-required">Corrections Sent</option>
              <option value="pending">Pending</option>
              <option value="submitted">Submitted</option>
              <option value="stage-pending">Stage Pending</option>
              <option value="stage-completed">Stage Completed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Task List */}
      {loading ? (
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-indigo-600"></div>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className={`text-center py-12 rounded-xl ${isDarkMode ? 'bg-slate-800' : 'bg-white'} border ${isDarkMode ? 'border-slate-700' : 'border-gray-200'}`}>
          <p className={`text-lg ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
            No tasks pending your review
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredTasks.map((task, index) => {
            // Create unique key based on task ID and stage number
            const uniqueKey = `${task.id}_stage_${task._stageNumber || 'default'}_${index}`;
            const taskThreads = doubtThreadsByTask[task.id] || [];
            const openThread = taskThreads.find(thread => thread.status === DOUBT_STATUS.OPEN);
            const latestThread = taskThreads.length > 0 ? taskThreads[0] : null;
            return (
            <div
              key={uniqueKey}
              className={`p-6 rounded-xl border-2 ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} hover:shadow-lg transition-shadow`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <h3 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                      {task.title}
                      {task._stageNumber && (
                        <span className={`ml-2 px-2 py-1 rounded text-xs font-normal ${
                          isDarkMode ? 'bg-slate-700 text-slate-300' : 'bg-gray-200 text-gray-700'
                        }`}>
                          Stage {task._stageNumber}
                        </span>
                      )}
                    </h3>
                    {(() => {
                      // CRITICAL: Check if THIS SPECIFIC STAGE is reopened (for badge display)
                      let stageHistoryForBadge = task._stageHistory;
                      if (!stageHistoryForBadge && task._stageNumber !== undefined && task.stageHistory) {
                        stageHistoryForBadge = task.stageHistory.find(h => {
                          const hStageOrder = Number(h.stageOrder);
                          const targetStageOrder = Number(task._stageNumber);
                          return hStageOrder === targetStageOrder;
                        });
                      }
                      
                      const isThisStageReopened = stageHistoryForBadge?.status === 'reopened';
                      const isTaskReopened = task.isReopened || task.reopenedAt;
                      const isCurrentStageBeingReopened = isTaskReopened && task._stageView === 'current' && task._stageNumber === task.currentStage;
                      const isCurrentlyReopened = isThisStageReopened || isCurrentStageBeingReopened;
                      
                      // Check if this stage is completed (not reopened, not current)
                      const isStageCompleted = !isCurrentlyReopened && (task._displayStatus === 'stage-completed' || task._stageView === 'completed');
                      const isStagePending = !isCurrentlyReopened && (task._displayStatus === 'stage-pending' || task._stageView === 'pending');
                      
                      // CRITICAL: Only show workflow status badge for active/reopened stages, NOT for completed stages
                      const teamLeaderId = UserIdResolver.getUserId(currentTeamLeader);
                      const workflowStatus = (!isStageCompleted && !isStagePending) ? getWorkflowStatusForRole(task, 'team-leader', teamLeaderId) : null;
                      
                      // Show badges based on stage state
                      return (
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Show "Task Reopen" badge if this stage is currently reopened */}
                          {isCurrentlyReopened && (
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold border-2 ${
                              isDarkMode ? 'bg-orange-900/50 text-orange-300 border-orange-500' : 'bg-orange-100 text-orange-700 border-orange-400'
                            }`}>
                              Task Reopen
                            </span>
                          )}
                          
                          {/* For completed stages, show ONLY "Stage Completed" badge (no workflow status) */}
                          {isStageCompleted && (
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              isDarkMode ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700'
                            }`}>
                              Stage Completed
                            </span>
                          )}
                          
                          {/* For pending stages, show locked badge */}
                          {isStagePending && (
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              isDarkMode ? 'bg-slate-800/70 text-slate-300 border border-slate-600' : 'bg-gray-100 text-gray-700 border border-gray-300'
                            }`}>
                              Stage Pending (Locked)
                            </span>
                          )}
                          
                          {/* Show flow-wise status badge ONLY for active/reopened stages (not completed) */}
                          {!isStageCompleted && !isStagePending && workflowStatus && (
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              workflowStatus.includes('Pending') || workflowStatus.includes('Awaiting')
                                ? isDarkMode ? 'bg-yellow-900/30 text-yellow-400' : 'bg-yellow-100 text-yellow-700'
                                : workflowStatus.includes('Completed') || workflowStatus.includes('Approved')
                                ? isDarkMode ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700'
                                : workflowStatus.includes('Corrections Required')
                                ? isDarkMode ? 'bg-orange-900/30 text-orange-400' : 'bg-orange-100 text-orange-700'
                                : isDarkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-700'
                            }`}>
                              {workflowStatus}
                            </span>
                          )}
                          
                          {/* Fallback to task status badge if no workflow status and not completed */}
                          {!isStageCompleted && !isStagePending && !workflowStatus && (
                            <TaskStatusBadge status={task.status} size="sm" />
                          )}

                          {/* Doubt status badges */}
                          {openThread && (task._stageView === 'current' || task._displayStatus === 'reopened') && (
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                              isDarkMode
                                ? 'bg-purple-900/30 text-purple-300 border-purple-600'
                                : 'bg-purple-100 text-purple-700 border-purple-300'
                            }`}>
                              Doubt Raised – Requires Assistance
                            </span>
                          )}
                          {!openThread && (task._stageView === 'current' || task._displayStatus === 'reopened') && latestThread && latestThread.status === DOUBT_STATUS.ANSWERED && (
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                              isDarkMode
                                ? 'bg-teal-900/30 text-teal-300 border-teal-600'
                                : 'bg-teal-100 text-teal-700 border-teal-300'
                            }`}>
                              Doubt Answered
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                  
                  {task.description && (
                    <p className={`mb-3 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      {task.description}
                    </p>
                  )}
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div>
                      <p className={`text-xs font-semibold ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Assigned To
                      </p>
                      <p className={isDarkMode ? 'text-gray-300' : 'text-gray-900'}>
                        {task._stageDoer || task.assignedToName}
                      </p>
                    </div>
                    <div>
                      <p className={`text-xs font-semibold ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Checker
                      </p>
                      <p className={isDarkMode ? 'text-gray-300' : 'text-gray-900'}>
                        {task._stageChecker || task.checkerName}
                      </p>
                    </div>
                    <div>
                      <p className={`text-xs font-semibold ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Category
                      </p>
                      <p className={isDarkMode ? 'text-gray-300' : 'text-gray-900'}>
                        {task._stageCategory || task.categoryPath}
                      </p>
                    </div>
                    <div>
                      <p className={`text-xs font-semibold ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Priority
                      </p>
                      <p className={isDarkMode ? 'text-gray-300' : 'text-gray-900'}>
                        {task.priority}
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="flex gap-2 ml-4">
                  {(() => {
                    // CRITICAL: Check if THIS SPECIFIC STAGE is reopened (not the task level)
                    // A stage is reopened ONLY if its history entry has status 'reopened'
                    // We MUST check the stage-specific history, not the task-level flag
                    
                    // First, try to use the stored _stageHistory (most reliable)
                    // If not available, look up from task.stageHistory using stageNumber
                    let stageHistoryForButton = task._stageHistory;
                    
                    // Fallback: Look up stage history if _stageHistory is not set
                    if (!stageHistoryForButton && task._stageNumber !== undefined && task.stageHistory) {
                      stageHistoryForButton = task.stageHistory.find(h => {
                        const hStageOrder = Number(h.stageOrder);
                        const targetStageOrder = Number(task._stageNumber);
                        return hStageOrder === targetStageOrder;
                      });
                    }
                    
                    // ONLY check if THIS specific stage has 'reopened' status
                    // Do NOT use task-level isReopened flag because it applies to the whole task
                    const isThisStageReopened = stageHistoryForButton?.status === 'reopened';
                    
                    // Also check if this is the current stage AND task is reopened (the stage being reopened)
                    // This handles the case where the stage history hasn't been updated yet but task is reopened
                    const isTaskReopened = task.isReopened || task.reopenedAt;
                    const isCurrentStageBeingReopened = isTaskReopened && task._stageView === 'current' && task._stageNumber === task.currentStage;
                    
                    // This stage is currently reopened ONLY if:
                    // 1. This specific stage's history has 'reopened' status, OR
                    // 2. Task is reopened AND this is the current stage (the one actively being reopened)
                    // IMPORTANT: Do NOT consider other stages as reopened just because task.isReopened is true
                    const isCurrentlyReopened = isThisStageReopened || isCurrentStageBeingReopened;
                    
                    // Use the same condition as the badge to determine if stage is completed
                    const isStageCompleted = task._displayStatus === 'stage-completed' || task._stageView === 'completed';
                    const isStagePending = task._displayStatus === 'stage-pending' || task._stageView === 'pending';
                    const isFinallyApproved = task.status === 'finally-approved' || task.status === 'completed';
                    const representsCurrentStage = task._stageNumber === task.currentStage;
 
                    // If THIS stage is completed or finally approved (and not reopened), allow Reopen
                    const shouldShowReopen = (isStageCompleted || isFinallyApproved) && !isCurrentlyReopened;
                     // If THIS stage is reopened OR not completed (current stage), show Review button
                    const shouldShowReview = !isStagePending && (isCurrentlyReopened || (representsCurrentStage && !isStageCompleted && !isFinallyApproved));
                    
                    // CRITICAL: Check if ANY stage from the same workflow is already reopened
                    // This prevents reopening multiple stages simultaneously for data integrity
                    const allTasks = TaskService.getAllTasks();
                    let isReopenDisabled = false;
                    let reopenedStageInfo = null;
                    
                    if (task.userDependencyId) {
                      // Find all tasks from the same workflow
                      const sameWorkflowTasks = allTasks.filter(t => 
                        t.userDependencyId && 
                        t.userDependencyId === task.userDependencyId
                      );
                      
                      // Check if ANY stage in ANY task has 'reopened' status
                      for (const workflowTask of sameWorkflowTasks) {
                        if (workflowTask.stageHistory && workflowTask.stageHistory.length > 0) {
                          const reopenedStage = workflowTask.stageHistory.find(h => h.status === 'reopened');
                          if (reopenedStage) {
                            // Found a reopened stage - disable reopen button
                            isReopenDisabled = true;
                            reopenedStageInfo = {
                              stageOrder: reopenedStage.stageOrder,
                              taskId: workflowTask.id,
                              taskTitle: workflowTask.title,
                              reopenedAt: reopenedStage.reopenedAt
                            };
                            break; // Stop checking once we find one
                          }
                        }
                        
                        // Also check task-level isReopened flag as fallback
                        if (workflowTask.id !== task.id && (workflowTask.isReopened || workflowTask.reopenedAt)) {
                          isReopenDisabled = true;
                          reopenedStageInfo = {
                            taskId: workflowTask.id,
                            taskTitle: workflowTask.title,
                            currentStage: workflowTask.currentStage,
                            reopenedAt: workflowTask.reopenedAt
                          };
                          break;
                        }
                      }
                    }
                    
                    // Debug logging for all tasks to see what's happening
                    console.log('🔍 Button visibility check:', {
                      taskId: task.id,
                      taskTitle: task.title,
                      stageNumber: task._stageNumber,
                      _displayStatus: task._displayStatus,
                      _stageView: task._stageView,
                      status: task.status,
                      stageHistoryStatus: stageHistoryForButton?.status,
                      isThisStageReopened: isThisStageReopened,
                      isTaskReopened: isTaskReopened,
                      isCurrentlyReopened: isCurrentlyReopened,
                      isStageCompleted: isStageCompleted,
                      isFinallyApproved: isFinallyApproved,
                      shouldShowReopen: shouldShowReopen,
                      shouldShowReview: shouldShowReview,
                      isReopenDisabled: isReopenDisabled,
                      reopenedStageInfo: reopenedStageInfo
                    });
                    
                    return (
                      <>
                        {openThread && (task._stageView === 'current' || task._displayStatus === 'reopened') && (
                          <button
                            onClick={() => handleAnswerDoubt(task, openThread)}
                            className={`px-6 py-2 rounded-lg font-semibold transition-colors flex items-center gap-2 ${
                              isDarkMode
                                ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-md hover:shadow-lg'
                                : 'bg-purple-500 hover:bg-purple-600 text-white shadow-md hover:shadow-lg'
                            }`}
                          >
                            <MessageCircleQuestion size={18} />
                            Answer FAQs
                          </button>
                        )}
                        {shouldShowReview && (
                <button
                  onClick={() => handleReviewTask(task)}
                            className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
                    isDarkMode
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-indigo-500 hover:bg-indigo-600 text-white'
                  }`}
                >
                  Review
                </button>
                        )}
                        {shouldShowReopen && (
                          <button
                            onClick={() => handleReopenTask(task)}
                            disabled={isReopenDisabled}
                            title={
                              isReopenDisabled 
                                ? reopenedStageInfo 
                                  ? `Cannot reopen: Stage ${reopenedStageInfo.stageOrder || reopenedStageInfo.currentStage || 'N/A'} is already reopened. Complete that stage first to avoid data conflicts.`
                                  : 'Another stage from this workflow is already reopened. Complete that stage first.'
                                : 'Reopen this stage for corrections'
                            }
                            className={`px-6 py-2 rounded-lg font-semibold transition-colors ${
                              isReopenDisabled
                                ? isDarkMode
                                  ? 'bg-gray-700 text-gray-500 cursor-not-allowed opacity-50'
                                  : 'bg-gray-300 text-gray-500 cursor-not-allowed opacity-50'
                                : isDarkMode
                                ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-md hover:shadow-lg'
                                : 'bg-orange-500 hover:bg-orange-600 text-white shadow-md hover:shadow-lg'
                            }`}
                          >
                            <svg className="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reopen
                          </button>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Review Modal */}
      {showReviewModal && selectedTask && (
        <TeamLeaderReviewModal
          task={selectedTask}
          onApprove={handleApproveTask}
          onRequireCorrection={handleRequireCorrection}
          onCancel={() => {
            setShowReviewModal(false);
            setSelectedTask(null);
          }}
          isDarkMode={isDarkMode}
        />
      )}

      {showAnswerModal && activeDoubtThread && activeDoubtTask && (
         <AnswerDoubtModal
           task={activeDoubtTask}
           thread={activeDoubtThread}
           currentUser={currentTeamLeader}
           onClose={() => {
             setShowAnswerModal(false);
             setActiveDoubtThread(null);
             setActiveDoubtTask(null);
           }}
           onSuccess={() => {
             setShowAnswerModal(false);
             setActiveDoubtThread(null);
             setActiveDoubtTask(null);
             loadTeamLeaderTasks();
           }}
         />
       )}
    </div>
  );
};

export default TeamLeaderTaskList;

