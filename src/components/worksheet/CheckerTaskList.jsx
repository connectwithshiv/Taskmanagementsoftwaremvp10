import React, { useState, useEffect } from 'react';
import { FileText, Search, AlertCircle, CheckCircle } from 'lucide-react';
import TaskReviewModal from '../task/TaskReviewModal';
import TaskService from '../../services/taskService';
import { UserIdResolver } from '../user/UserIdResolver';
import TaskStatusBadge from '../task/TaskStatusBadge';
import getWorkflowStatusForRole from '../../utils/workflowStatusHelper';

// Import UserDependencyService to check stage assignments
import UserDependencyService from '../../services/userDependencyService';

/**
 * Get stage-specific display information (category, doer name, checker name, etc.)
 * based on the viewing user's stage assignment, not the task's current stage
 * CRITICAL: When a task is reopened, task-level properties reflect the reopened stage,
 * so we must use stage-specific lookups to show correct information to other stage users
 */
const getStageSpecificDisplayInfo = (task, userId, role) => {
  if (!task.workflowId || !task.userDependencyId || !UserDependencyService) {
    // Non-workflow task - return current task info
    return {
      doerName: task.assignedToName,
      checkerName: task.checkerName,
      categoryName: task.categoryPath,
      categoryId: task.categoryId
    };
  }

  try {
    const userIdString = String(userId);
    const dependency = UserDependencyService.getUserDependencyById(task.userDependencyId);
    if (!dependency || !dependency.stageAssignments) {
      return {
        doerName: task.assignedToName,
        checkerName: task.checkerName,
        categoryName: task.categoryPath,
        categoryId: task.categoryId
      };
    }

    // Find which stage this user is assigned to
    let userStageOrder = null;
    let stageAssignment = null;
    
    for (const assignment of dependency.stageAssignments) {
      if (role === 'checker') {
        if (String(assignment.checkerId) === userIdString) {
          userStageOrder = assignment.stageOrder;
          stageAssignment = assignment;
          break;
        }
      } else if (role === 'doer') {
        if (String(assignment.userId) === userIdString) {
          userStageOrder = assignment.stageOrder;
          stageAssignment = assignment;
          break;
        }
      }
    }

    // If we found the user's stage assignment, use its details
    if (stageAssignment) {
      return {
        doerName: stageAssignment.userName,
        checkerName: stageAssignment.checkerName,
        categoryName: stageAssignment.categoryName || task.categoryPath,
        categoryId: stageAssignment.categoryId || task.categoryId,
        stageOrder: userStageOrder
      };
    }

    // Fallback to task-level properties if stage not found
    return {
      doerName: task.assignedToName,
      checkerName: task.checkerName,
      categoryName: task.categoryPath,
      categoryId: task.categoryId
    };
  } catch (e) {
    console.error('Error getting stage-specific display info:', e);
    return {
      doerName: task.assignedToName,
      checkerName: task.checkerName,
      categoryName: task.categoryPath,
      categoryId: task.categoryId
    };
  }
};

/**
 * Get stage-specific information for a user viewing a task
 * Returns the correct doer name, submission date, etc. for the user's stage
 */
const getStageSpecificInfo = (task, userId, role) => {
  if (!task.workflowId || !task.userDependencyId || !UserDependencyService) {
    // Non-workflow task - return current task info
    return {
      doerName: task.assignedToName,
      submissionDate: task.review?.submittedAt,
      stageOrder: null
    };
  }

  const userIdString = String(userId);
  let userStageOrder = null;
  let stageInfo = null;

  // Find which stage this user is assigned to
  try {
    const dependency = UserDependencyService.getUserDependencyById(task.userDependencyId);
    if (dependency && dependency.stageAssignments) {
      // Find the stage where this user is assigned
      for (const stageAssignment of dependency.stageAssignments) {
        if (role === 'checker') {
          if (String(stageAssignment.checkerId) === userIdString) {
            userStageOrder = stageAssignment.stageOrder;
            stageInfo = stageAssignment;
            break;
          }
        } else if (role === 'doer') {
          if (String(stageAssignment.userId) === userIdString) {
            userStageOrder = stageAssignment.stageOrder;
            stageInfo = stageAssignment;
            break;
          }
        }
      }
    }
  } catch (e) {
    console.error('Error getting stage info:', e);
  }

  // DEBUG: Log stage comparison
  console.log('🔍 getStageSpecificInfo for checker - START:', {
    taskId: task.id,
    taskTitle: task.title,
    userId: userIdString,
    role: role,
    userStageOrder: userStageOrder,
    taskCurrentStage: task.currentStage,
    taskCurrentStageType: typeof task.currentStage,
    userStageOrderType: typeof userStageOrder,
    isCurrentStage: userStageOrder === task.currentStage,
    isNextStage: userStageOrder && Number(userStageOrder) > Number(task.currentStage),
    isCompletedStage: userStageOrder && Number(userStageOrder) < Number(task.currentStage),
    taskAssignedTo: task.assignedTo,
    taskReviewSubmittedAt: task.review?.submittedAt,
    hasStageInfo: !!stageInfo
  });

  // If user is assigned to current stage, use current task info
  if (userStageOrder && Number(userStageOrder) === Number(task.currentStage)) {
    // User is on current stage
    // CRITICAL: Only show submission badge if doer has actually submitted the task
    // Hide submission badge when task is just assigned (status: 'pending')
    let currentStageSubmissionDate = null;
    let currentStageDoerName = task.assignedToName;
    let checkerReviewDate = null; // Checker's own review/approval date
    
    // Only show submission date if task has been submitted (not 'pending')
    // Check if task status indicates submission has occurred
    const submittedStatuses = ['submitted', 'under-review', 'revision-required', 'initially-approved', 'finally-approved', 'completed', 'approved'];
    const hasSubmitted = submittedStatuses.includes(task.status) || 
                         (task.review?.submittedAt && task.status !== 'pending');
    
    if (hasSubmitted && task.review?.submittedAt) {
      // Task has been submitted - show submission date and doer name
      currentStageSubmissionDate = task.review.submittedAt;
    } else {
      // Task not submitted yet - don't show doer name or submission date
      currentStageDoerName = null;
    }
    
    // Get checker's own review/approval date (separate from doer's submission)
    // CRITICAL: Only show review badge if THIS checker (current checker) has actually reviewed
    // Must verify that task.review?.reviewedBy EXACTLY matches the current checker's ID
    // This prevents next stage checkers from seeing previous stage checker's review badge
    const currentCheckerId = String(userId);
    const reviewerId = task.review?.reviewedBy ? String(task.review.reviewedBy) : null;
    
    // CRITICAL: Only show if the current checker is the one who actually reviewed
    // Don't use task.checkerId because it changes when task moves to next stage
    const isCurrentCheckerReviewed = reviewerId && currentCheckerId === reviewerId;
    
    if (task.review?.reviewedAt && isCurrentCheckerReviewed) {
      // THIS checker has reviewed - show review date immediately
      // Don't wait for team leader approval - show as soon as checker reviews
      checkerReviewDate = task.review.reviewedAt;
      console.log('✅ Current checker has reviewed - showing review date:', {
        checkerReviewDate: checkerReviewDate,
        currentCheckerId: currentCheckerId,
        reviewerId: reviewerId,
        match: currentCheckerId === reviewerId
      });
    } else {
      // This checker hasn't reviewed yet - don't show review date
      checkerReviewDate = null;
      console.log('❌ Current checker has NOT reviewed yet - hiding review badge:', {
        hasReviewedAt: !!task.review?.reviewedAt,
        isCurrentCheckerReviewed: isCurrentCheckerReviewed,
        currentCheckerId: currentCheckerId,
        reviewerId: reviewerId,
        match: currentCheckerId === reviewerId
      });
    }
    
    console.log('✅ Current stage checker - returning current task info:', {
      userStageOrder: userStageOrder,
      taskCurrentStage: task.currentStage,
      taskStatus: task.status,
      hasSubmitted: hasSubmitted,
      submissionDate: currentStageSubmissionDate,
      doerName: currentStageDoerName,
      checkerReviewDate: checkerReviewDate,
      hasReviewed: !!task.review?.reviewedAt
    });
    
    return {
      doerName: currentStageDoerName, // null if not submitted yet
      submissionDate: currentStageSubmissionDate, // Doer's submission date (null if not submitted yet)
      checkerReviewDate: checkerReviewDate, // Checker's own review/approval date (null if not reviewed yet)
      stageOrder: userStageOrder,
      stageInfo: stageInfo
    };
  }

  // If user worked on a completed stage, get info from stageHistory ONLY
  if (userStageOrder && Number(userStageOrder) < Number(task.currentStage) && task.stageHistory) {
    console.log('🔍 Looking for stageHistory for completed stage:', {
      userStageOrder: userStageOrder,
      taskCurrentStage: task.currentStage,
      stageHistoryLength: task.stageHistory.length,
      stageHistoryEntries: task.stageHistory.map(h => ({
        stageOrder: h.stageOrder,
        stageOrderType: typeof h.stageOrder,
        userName: h.userName,
        approvedAt: h.approvedAt,
        reviewedAt: h.reviewedAt
      }))
    });
    
    // Try to find stageHistory - handle both number and string comparisons
    const stageHistory = task.stageHistory.find(h => {
      const hStageOrder = Number(h.stageOrder);
      const userStage = Number(userStageOrder);
      return hStageOrder === userStage || String(h.stageOrder) === String(userStageOrder);
    });
    
    if (stageHistory) {
      // User worked on a completed stage - show their stage's info from stageHistory
      // Doer's submission date (when doer submitted for this stage)
      const doerSubmissionDate = stageHistory.approvedAt || stageHistory.reviewedAt;
      // Checker's review date - only show if checker actually reviewed (has reviewedAt)
      // CRITICAL: Only show if checker has actually reviewed, not just if stage is completed
      let checkerReviewDate = null;
      if (stageHistory.reviewedAt) {
        // Checker has reviewed - show review date
        checkerReviewDate = stageHistory.reviewedAt;
      } else if (stageHistory.approvedAt && stageHistory.checkerId) {
        // If approvedAt exists and checkerId is present, checker has reviewed
        checkerReviewDate = stageHistory.approvedAt;
      }
      
      console.log('✅ Completed stage checker - returning stageHistory info:', {
        userStageOrder: userStageOrder,
        taskCurrentStage: task.currentStage,
        stageHistory: stageHistory,
        doerName: stageHistory.userName || stageInfo?.userName,
        submissionDate: doerSubmissionDate, // Doer's submission date
        checkerReviewDate: checkerReviewDate, // Checker's review date (only if reviewed)
        approvedAt: stageHistory.approvedAt,
        reviewedAt: stageHistory.reviewedAt
      });
      return {
        doerName: stageHistory.userName || stageInfo?.userName,
        submissionDate: doerSubmissionDate, // Doer's submission date from stageHistory
        checkerReviewDate: checkerReviewDate, // Checker's own review/approval date (null if not reviewed)
        stageOrder: userStageOrder,
        stageInfo: stageInfo
      };
    } else {
      // Stage history not found for completed stage - don't show info
      console.log('⚠️ Completed stage checker but no stageHistory found - returning null:', {
        userStageOrder: userStageOrder,
        taskCurrentStage: task.currentStage,
        searchedStageOrder: userStageOrder,
        availableStageOrders: task.stageHistory.map(h => h.stageOrder)
      });
      return {
        doerName: null,
        submissionDate: null,
        checkerReviewDate: null,
        stageOrder: userStageOrder,
        stageInfo: stageInfo
      };
    }
  }

  // CRITICAL: If user is next stage checker (userStageOrder > task.currentStage)
  // They should NOT see any submission info from previous/current stages
  if (userStageOrder && Number(userStageOrder) > Number(task.currentStage)) {
    console.log('🚫 NEXT STAGE CHECKER - returning null (no submission info):', {
      userStageOrder: userStageOrder,
      taskCurrentStage: task.currentStage,
      comparison: `${userStageOrder} > ${task.currentStage}`
    });
    return {
      doerName: null, // Next stage checker - don't show previous stage doer name
      submissionDate: null, // Next stage checker - don't show previous stage submission date
      checkerReviewDate: null, // Next stage checker - don't show previous stage review date
      stageOrder: userStageOrder,
      stageInfo: stageInfo
    };
  }

  // If user is not on current stage and not completed stage and not next stage
  // This shouldn't normally happen, but return null to be safe
  if (userStageOrder && Number(userStageOrder) !== Number(task.currentStage)) {
    console.log('🚫 User not on current stage (unknown case) - returning null:', {
      userStageOrder: userStageOrder,
      taskCurrentStage: task.currentStage
    });
    return {
      doerName: null,
      submissionDate: null,
      checkerReviewDate: null,
      stageOrder: userStageOrder,
      stageInfo: stageInfo
    };
  }

  // Fallback: If we can't determine the stage or userStageOrder is null
  // This should NEVER happen for workflow tasks, but if it does, don't show any info
  // CRITICAL: Do NOT fall back to current task info - that would show wrong stage's info
  console.log('⚠️ Could not determine stage info - returning null (safe fallback):', {
    userStageOrder: userStageOrder,
    taskCurrentStage: task.currentStage,
    hasWorkflowId: !!task.workflowId,
    hasUserDependencyId: !!task.userDependencyId
  });
                return {
                  doerName: null, // Always null for fallback - never show current task info
                  submissionDate: null, // Always null for fallback - never show current task info
                  checkerReviewDate: null, // Always null for fallback
                  stageOrder: userStageOrder,
                  stageInfo: stageInfo
                };
};

/**
 * Checker Task List Component
 * Shows tasks submitted by Doers that need to be checked
 */
const CheckerTaskList = ({ 
  currentChecker, 
  categories = [],
  isDarkMode = false
}) => {
  const [tasks, setTasks] = useState([]);
  const [filteredTasks, setFilteredTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [taskForReview, setTaskForReview] = useState(null);

  // Load tasks assigned to this checker
  const loadCheckerTasks = () => {
    setLoading(true);
    try {
      const allTasks = TaskService.getAllTasks();
      
      // Use UserIdResolver to get canonical ID (handles all ID formats)
      const checkerId = UserIdResolver.getUserId(currentChecker);
      
      console.log('🔍 Loading checker tasks for:', {
        checkerName: currentChecker.username || currentChecker.name,
        checkerId: checkerId,
        checkerIdType: typeof checkerId,
        currentChecker: {
          id: currentChecker.id,
          user_id: currentChecker.user_id
        },
        totalTasks: allTasks.length
      });
      
      // Filter tasks where this checker is assigned OR worked on a COMPLETED stage
      // CRITICAL: Do NOT show tasks to next stage checkers (they shouldn't see tasks until their stage starts)
      const myTasks = allTasks.filter(task => {
        // CRITICAL: For workflow tasks, determine assignment based on stage, not task-level properties
        // Task-level properties (task.checkerId) reflect the CURRENT stage (which may be reopened),
        // so we must check the user's actual stage assignment
        let isCurrentlyAssigned = false;
        let isNextStageChecker = false;
        let isCompletedStageChecker = false;
        let userStageOrder = null;
        
        if (task.workflowId && task.userDependencyId && UserDependencyService) {
          try {
            const dependency = UserDependencyService.getUserDependencyById(task.userDependencyId);
            if (dependency && dependency.stageAssignments) {
              for (const stageAssignment of dependency.stageAssignments) {
                if (String(stageAssignment.checkerId) === String(checkerId)) {
                  userStageOrder = Number(stageAssignment.stageOrder);
                  const taskCurrentStage = Number(task.currentStage);
                  
                  // Check if this stage was already completed (has 'stage-completed' status in history)
                  const stageHistory = task.stageHistory?.find(h => Number(h.stageOrder) === userStageOrder);
                  const isStageCompleted = stageHistory?.status === 'stage-completed';
                  
                  // User is "currently assigned" if their stage matches currentStage
                  // BUT: If task is reopened, currentStage might be reset, so also check if stage is completed
                  if (userStageOrder === taskCurrentStage) {
                    // This is the current stage - checker is currently assigned
                    isCurrentlyAssigned = true;
                    console.log('✅ Current stage checker (currently assigned):', {
                      taskTitle: task.title,
                      checkerId: checkerId,
                      checkerStageOrder: userStageOrder,
                      taskCurrentStage: taskCurrentStage
                    });
                  } else if (userStageOrder > taskCurrentStage) {
                    // This is a "next stage" checker
                    if (isStageCompleted) {
                      // But the stage was already completed, so show it (not a true "next stage")
                      isCompletedStageChecker = true;
                      console.log('✅ Completed stage checker (showing despite being "next" due to reopen):', {
                        taskTitle: task.title,
                        checkerId: checkerId,
                        checkerStageOrder: userStageOrder,
                        taskCurrentStage: taskCurrentStage,
                        stageStatus: stageHistory?.status
                      });
                    } else {
                      // True next stage (not completed yet) - filter out
                      isNextStageChecker = true;
                      console.log('🚫 Next stage checker filtered out (should not see task):', {
                        taskTitle: task.title,
                        checkerId: checkerId,
                        checkerStageOrder: userStageOrder,
                        taskCurrentStage: taskCurrentStage
                      });
                    }
                  }
                  break;
                }
              }
            }
          } catch (e) {
            console.error('Error checking stage assignment:', e);
          }
        } else {
          // Non-workflow task - use task-level checkerId
          isCurrentlyAssigned = String(task.checkerId) === String(checkerId);
        }
        
        // If this is a next stage checker (and NOT a completed stage), don't show the task
        if (isNextStageChecker && !isCompletedStageChecker) {
          return false;
        }
        
        // For workflow tasks, check if checker worked on a COMPLETED stage (not current stage)
        // CRITICAL: When a task is reopened, completed stages might appear as "next" due to currentStage reset
        // But they should still be visible if they have 'stage-completed' status
        let workedOnCompletedStage = false;
        if (task.workflowId && task.userDependencyId && task.stageHistory && task.stageHistory.length > 0) {
          // Check if checker worked on any stage that is completed
          // CRITICAL: Check stageHistory status, not just stageOrder comparison
          // When a task is reopened, currentStage might be reset, but completed stages
          // should still show if they have 'stage-completed' status in history
          workedOnCompletedStage = task.stageHistory.some(stage => {
            const stageCheckerId = stage.checkerId || stage.reviewedBy;
            const isCheckerMatch = String(stageCheckerId) === String(checkerId);
            // Stage is completed if it has 'stage-completed' status in history
            // This is the ONLY reliable indicator when task is reopened
            // Don't rely on stageOrder < currentStage because currentStage can be reset
            const isCompletedStage = stage.status === 'stage-completed';
            return isCheckerMatch && isCompletedStage;
          });
        }
        
        // Show task if:
        // 1. Currently assigned to this stage, OR
        // 2. Worked on a completed stage, OR
        // 3. Is a completed stage checker (was filtered as "next" but is actually completed)
        const matches = isCurrentlyAssigned || workedOnCompletedStage || isCompletedStageChecker;
        
        if (matches) {
          console.log('✅ Task matched:', task.title, 'checkerId:', task.checkerId, 'status:', task.status, 'correctionType:', task.correctionType, 'isCurrentlyAssigned:', isCurrentlyAssigned, 'workedOnCompletedStage:', workedOnCompletedStage, 'currentStage:', task.currentStage);
        }
        return matches;
      });
      
      // Also show tasks that didn't match for debugging
      const tasksWithChecker = allTasks.filter(t => t.checkerId);
      if (tasksWithChecker.length > 0) {
        console.log('🔍 All tasks with checker assigned:', tasksWithChecker.map(t => ({
          title: t.title,
          checkerId: t.checkerId,
          checkerIdType: typeof t.checkerId,
          checkerName: t.checkerName,
          status: t.status,
          correctionType: t.correctionType
        })));
      }
      
      // Sort by creation date (newest first)
      myTasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      setTasks(myTasks);
      console.log(`📊 Loaded ${myTasks.length} tasks for checker:`, currentChecker.username);
      
      if (myTasks.length === 0 && tasksWithChecker.length > 0) {
        console.warn('⚠️ No tasks matched but tasks with checker exist. Checking ID format...');
        console.warn('Looking for checkerId:', checkerId, 'but found:', tasksWithChecker[0]?.checkerId);
      }
    } catch (error) {
      console.error('Error loading checker tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  // Apply filters
  useEffect(() => {
    let result = [...tasks];

    // Filter by category
    if (selectedCategoryId !== 'all') {
      result = result.filter(t => t.categoryId === selectedCategoryId);
    }

    // Filter by status
    if (filterStatus !== 'all') {
      if (filterStatus === 'pending') {
        result = result.filter(t => t.status === 'pending' || t.status === 'in-progress');
      } else if (filterStatus === 'submitted') {
        result = result.filter(t => t.status === 'submitted' || t.status === 'under-review');
      } else if (filterStatus === 'reviewed') {
        result = result.filter(t => t.status === 'approved' || t.status === 'revision-required' || t.status === 'initially-approved' || t.status === 'finally-approved');
      } else {
        result = result.filter(t => t.status === filterStatus);
      }
    }

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(t =>
        t.title.toLowerCase().includes(term) ||
        t.description?.toLowerCase().includes(term) ||
        t.assignedToName?.toLowerCase().includes(term)
      );
    }

    setFilteredTasks(result);
  }, [tasks, filterStatus, searchTerm, selectedCategoryId]);

  // Load tasks on mount and user change
  useEffect(() => {
    loadCheckerTasks();
    
    // Listen for task updates
    const handleTaskUpdate = () => {
      loadCheckerTasks();
    };
    
    window.addEventListener('tasksUpdated', handleTaskUpdate);
    return () => {
      window.removeEventListener('tasksUpdated', handleTaskUpdate);
    };
  }, [currentChecker]);

  // Handle review task
  const handleReviewTask = (task) => {
    setTaskForReview(task);
    setShowReviewModal(true);
  };

  // Handle approve task
  const handleApproveTask = async (approvedChecklistItems, feedback) => {
    try {
      const checkerId = UserIdResolver.getUserId(currentChecker);
      
      console.log('🔍 Checker approving task:', {
        taskId: taskForReview.id,
        taskTitle: taskForReview.title,
        checkerId: checkerId,
        taskWorkflowId: taskForReview.workflowId,
        taskUserDependencyId: taskForReview.userDependencyId,
        taskCurrentStage: taskForReview.currentStage,
        taskTeamLeaderId: taskForReview.teamLeaderId,
        taskStatus: taskForReview.status
      });
      
      const result = await TaskService.approveTask(
        taskForReview.id,
        checkerId,
        feedback,
        null,
        approvedChecklistItems
      );
      
      console.log('🔍 Checker approval result:', result);
      
      if (result.success) {
        alert('✅ Task approved successfully!');
        loadCheckerTasks();
        setShowReviewModal(false);
        setTaskForReview(null);
      } else {
        alert(`Error: ${result.message}`);
      }
    } catch (error) {
      console.error('Error approving task:', error);
      alert('Error approving task');
    }
  };

  // Handle require revision
  const handleRequireRevision = async (approvedChecklistItems, feedback) => {
    try {
      const result = await TaskService.requireRevision(
        taskForReview.id,
        currentChecker.id || currentChecker.user_id,
        feedback,
        approvedChecklistItems
      );
      
      if (result.success) {
        alert('✅ Revision requested successfully!');
        loadCheckerTasks();
        setShowReviewModal(false);
        setTaskForReview(null);
      } else {
        alert(`Error: ${result.message}`);
      }
    } catch (error) {
      console.error('Error requiring revision:', error);
      alert('Error requiring revision');
    }
  };

  // Task Card Component
  const TaskCard = ({ task }) => {
    const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'approved';
    const checkerId = UserIdResolver.getUserId(currentChecker);
    const workflowStatus = getWorkflowStatusForRole(task, 'checker', checkerId);
    
    return (
      <div className={`p-6 rounded-lg ${
        isDarkMode ? 'bg-slate-800' : 'bg-white'
      } shadow-lg hover:shadow-xl transition-all duration-300 border-l-4 ${
        task.status === 'approved' ? 'border-green-500' :
        task.status === 'revision-required' ? 'border-orange-500' :
        task.status === 'submitted' || task.status === 'under-review' ? 'border-blue-500' :
        task.status === 'in-progress' ? 'border-blue-500' :
        isOverdue ? 'border-red-500' : 'border-gray-300'
      }`}>
        <div className="flex items-start justify-between gap-4">
          {/* Task Info */}
          <div className="flex-1 space-y-3">
            {/* Title and Status */}
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className={`text-xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                {task.title}
              </h3>
              
              {workflowStatus ? (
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
              ) : (
                <TaskStatusBadge status={task.status} size="sm" />
              )}
            </div>

            {/* Description */}
            {task.description && (
              <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                {task.description}
              </p>
            )}

            {/* Meta Info */}
            <div className="flex flex-wrap gap-4 text-sm">
              {/* Category - Use stage-specific category, not task-level */}
              {(() => {
                const displayInfo = getStageSpecificDisplayInfo(task, checkerId, 'checker');
                return displayInfo.categoryName ? (
                  <div className={`flex items-center gap-2 px-3 py-1 rounded-lg ${
                    isDarkMode ? 'bg-slate-700' : 'bg-gray-100'
                  }`}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                    </svg>
                    <span className={isDarkMode ? 'text-gray-300' : 'text-gray-700'}>
                      {displayInfo.categoryName}
                    </span>
                  </div>
                ) : null;
              })()}
              
              {(() => {
                // Get stage-specific information for this checker
                const stageInfo = getStageSpecificInfo(task, checkerId, 'checker');
                const isCurrentStage = stageInfo.stageOrder && Number(stageInfo.stageOrder) === Number(task.currentStage);
                const isCompletedStage = stageInfo.stageOrder && Number(stageInfo.stageOrder) < Number(task.currentStage);
                const isNextStage = stageInfo.stageOrder && Number(stageInfo.stageOrder) > Number(task.currentStage);
                
                console.log('📊 Display stageInfo for checker:', {
                  taskId: task.id,
                  taskTitle: task.title,
                  checkerId: checkerId,
                  stageInfo: stageInfo,
                  stageInfoStageOrder: stageInfo.stageOrder,
                  taskCurrentStage: task.currentStage,
                  taskStatus: task.status,
                  isCurrentStage: isCurrentStage,
                  isCompletedStage: isCompletedStage,
                  isNextStage: isNextStage,
                  willShowDoerName: !!stageInfo.doerName,
                  willShowSubmissionDate: !!stageInfo.submissionDate,
                  submissionDateValue: stageInfo.submissionDate,
                  willShowReviewDate: !!stageInfo.checkerReviewDate,
                  checkerReviewDateValue: stageInfo.checkerReviewDate,
                  taskReviewReviewedAt: task.review?.reviewedAt,
                  taskApprovedAt: task.approvedAt
                });
                
                // CRITICAL: Next stage checkers should NEVER see submission badges
                if (isNextStage) {
                  console.log('🚫 NEXT STAGE CHECKER - Not showing any badges (userStageOrder > task.currentStage)');
                  return null;
                }
                
                // Also double-check: if submissionDate exists but user is not on current/completed stage, don't show it
                // This is an extra safety check to prevent showing wrong stage's submission info
                if (stageInfo.submissionDate && !isCurrentStage && !isCompletedStage) {
                  console.log('🚫 Safety check: submissionDate exists but user not on current/completed stage - hiding badge', {
                    stageInfoStageOrder: stageInfo.stageOrder,
                    taskCurrentStage: task.currentStage,
                    isCurrentStage: isCurrentStage,
                    isCompletedStage: isCompletedStage,
                    isNextStage: isNextStage
                  });
                  return null;
                }
                
                // FINAL SAFETY CHECK: If stageOrder is greater than currentStage, definitely don't show badges
                if (stageInfo.stageOrder && Number(stageInfo.stageOrder) > Number(task.currentStage)) {
                  console.log('🚫 FINAL SAFETY: stageOrder > currentStage - hiding all badges');
                  return null;
                }
                
                return (
                  <>
                    {/* Assigned To - Show doer name for checker's stage */}
                    {stageInfo.doerName && (
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-lg ${
                        isDarkMode ? 'bg-blue-900/30' : 'bg-blue-100'
                      }`}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <span className={isDarkMode ? 'text-blue-300' : 'text-blue-700'}>
                          By: {stageInfo.doerName}
                        </span>
                      </div>
                    )}

                    {/* Submission Date - Show doer's submission date as "Assigned" from checker's perspective */}
                    {stageInfo.submissionDate && (
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-lg ${
                        isDarkMode ? 'bg-green-900/30' : 'bg-green-100'
                      }`}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span className={`text-xs ${isDarkMode ? 'text-green-300' : 'text-green-700'}`}>
                          Assigned: {new Date(stageInfo.submissionDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    )}

                    {/* Checker Review Date - Show checker's own review/approval date (separate from doer's submission) */}
                    {/* CRITICAL: Only show if checker is on current stage (not next stage) AND has reviewed */}
                    {stageInfo.checkerReviewDate && isCurrentStage && !isNextStage && (
                      <div className={`flex items-center gap-2 px-3 py-1 rounded-lg ${
                        isDarkMode ? 'bg-purple-900/30' : 'bg-purple-100'
                      }`}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                        </svg>
                        <span className={`text-xs ${isDarkMode ? 'text-purple-300' : 'text-purple-700'}`}>
                          Reviewed: {new Date(stageInfo.checkerReviewDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Revision Count */}
              {task.revisedCount > 0 && (
                <div className={`flex items-center gap-2 px-3 py-1 rounded-lg ${
                  isDarkMode ? 'bg-orange-900/30' : 'bg-orange-100'
                }`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span className={`text-xs font-semibold ${isDarkMode ? 'text-orange-300' : 'text-orange-700'}`}>
                    {task.revisedCount} {task.revisedCount === 1 ? 'revision' : 'revisions'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3 min-w-[140px]">
            {(() => {
              // CRITICAL: Determine if this checker's stage is completed
              // Use stageHistory to check if this checker's stage has 'stage-completed' status
              const stageInfo = getStageSpecificInfo(task, checkerId, 'checker');
              const userStageOrder = stageInfo.stageOrder;
              const taskCurrentStage = Number(task.currentStage);
              const isCurrentStage = userStageOrder && Number(userStageOrder) === taskCurrentStage;
              
              // Check if this checker's stage is completed
              let isCompletedStage = false;
              if (task.workflowId && task.userDependencyId && task.stageHistory && userStageOrder) {
                const stageHistory = task.stageHistory.find(h => Number(h.stageOrder) === Number(userStageOrder));
                isCompletedStage = stageHistory?.status === 'stage-completed';
              }
              
              console.log('🔍 Checker button visibility check:', {
                taskTitle: task.title,
                checkerId: checkerId,
                userStageOrder: userStageOrder,
                taskCurrentStage: taskCurrentStage,
                isCurrentStage: isCurrentStage,
                isCompletedStage: isCompletedStage,
                taskStatus: task.status,
                workflowStatus: workflowStatus
              });
              
              // If this checker's stage is completed, only show "Stage Completed" status
              // Do NOT show action buttons (Review, Review Corrections, etc.)
              if (isCompletedStage && !isCurrentStage) {
                return (
                  <div className={`px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
                    isDarkMode ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700'
                  }`}>
                    <CheckCircle size={20} />
                    Stage Completed
                  </div>
                );
              }
              
              // Only show action buttons if checker is on CURRENT stage (not completed stage)
              // Review Button - only for current stage
              if (isCurrentStage && (task.status === 'submitted' || task.status === 'under-review' || 
                (task.status === 'revision-required' && (task.correctionType === 'checker' || task.correctionType === 'both')))) {
                return (
                  <button
                    onClick={() => handleReviewTask(task)}
                    className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2 ${
                      task.status === 'revision-required' 
                        ? 'bg-orange-600 hover:bg-orange-700 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    } shadow-md hover:shadow-lg transform hover:-translate-y-0.5`}
                  >
                    <CheckCircle size={20} />
                    {task.status === 'revision-required' ? 'Review Corrections' : 'Review Task'}
                  </button>
                );
              }
              
              // Locked Info - Only show for current stage checker, not completed stages
              if (isCurrentStage && (task.status === 'pending' || task.status === 'in-progress')) {
                return (
                  <div className={`px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
                    isDarkMode ? 'bg-slate-700 text-gray-400' : 'bg-gray-100 text-gray-600'
                  }`}>
                    <AlertCircle size={20} />
                    Not Submitted
                  </div>
                );
              }
              
              return null;
            })()}


            {/* Status Message - Show workflow status if available, but only if not on completed stage */}
            {(() => {
              const stageInfo = getStageSpecificInfo(task, checkerId, 'checker');
              const userStageOrder = stageInfo.stageOrder;
              
              // Check if this checker's stage is completed
              let isCompletedStage = false;
              if (task.workflowId && task.userDependencyId && task.stageHistory && userStageOrder) {
                const stageHistory = task.stageHistory.find(h => Number(h.stageOrder) === Number(userStageOrder));
                isCompletedStage = stageHistory?.status === 'stage-completed';
              }
              
              // Don't show workflow status message if stage is completed (already showing "Stage Completed" button above)
              if (isCompletedStage) {
                return null;
              }
              
              // Show workflow status for current stage
              if (workflowStatus) {
                return (
                  <div className={`px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
                    workflowStatus.includes('Pending') || workflowStatus.includes('Awaiting')
                      ? isDarkMode ? 'bg-yellow-900/30 text-yellow-400' : 'bg-yellow-100 text-yellow-700'
                      : workflowStatus.includes('Completed') || workflowStatus.includes('Approved')
                      ? isDarkMode ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700'
                      : workflowStatus.includes('Corrections Required')
                      ? isDarkMode ? 'bg-orange-900/30 text-orange-400' : 'bg-orange-100 text-orange-700'
                      : isDarkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-700'
                  }`}>
                    <CheckCircle size={20} />
                    {workflowStatus}
                  </div>
                );
              }
              
              // Fallback Reviewed Status for non-workflow tasks
              if (task.status === 'approved' || 
                (task.status === 'revision-required' && task.correctionType === 'doer') ||
                (task.status === 'finally-approved')) {
                return (
                  <div className={`px-5 py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
                    task.status === 'approved' || task.status === 'finally-approved'
                      ? isDarkMode ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-700'
                      : isDarkMode ? 'bg-orange-900/30 text-orange-400' : 'bg-orange-100 text-orange-700'
                  }`}>
                    <CheckCircle size={20} />
                    {task.status === 'finally-approved' ? 'Completed' : 'Reviewed'}
                  </div>
                );
              }
              
              return null;
            })()}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        {/* Search */}
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search className={`absolute left-3 top-1/2 transform -translate-y-1/2 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} size={20} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search tasks..."
              className={`w-full pl-10 pr-4 py-2.5 rounded-lg border ${
                isDarkMode 
                  ? 'bg-slate-700 border-slate-600 text-white placeholder-gray-400' 
                  : 'bg-white border-gray-300 placeholder-gray-500'
              } focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all`}
            />
          </div>
        </div>

        {/* Category Filter */}
        <select
          value={selectedCategoryId}
          onChange={(e) => setSelectedCategoryId(e.target.value)}
          className={`px-4 py-2.5 rounded-lg border font-medium ${
            isDarkMode 
              ? 'bg-slate-700 border-slate-600 text-white' 
              : 'bg-white border-gray-300 text-gray-700'
          } focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all cursor-pointer`}
        >
          <option value="all">All Categories</option>
          {categories.map(cat => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </select>

        {/* Status Filter */}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={`px-4 py-2.5 rounded-lg border font-medium ${
            isDarkMode 
              ? 'bg-slate-700 border-slate-600 text-white' 
              : 'bg-white border-gray-300 text-gray-700'
          } focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all cursor-pointer`}
        >
          <option value="all">All Status</option>
          <option value="pending">Pending/In Progress</option>
          <option value="submitted">Submitted/Under Review</option>
          <option value="reviewed">Reviewed</option>
        </select>

        {/* Refresh Button */}
        <button
          onClick={loadCheckerTasks}
          className={`px-4 py-2.5 rounded-lg font-medium transition-all ${
            isDarkMode 
              ? 'bg-blue-600 hover:bg-blue-700 text-white' 
              : 'bg-blue-500 hover:bg-blue-600 text-white'
          } shadow hover:shadow-md flex items-center gap-2`}
        >
          <svg className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {/* Task List */}
      <div className="space-y-4">
        {loading ? (
          <div className={`text-center py-16 rounded-xl ${
            isDarkMode ? 'bg-slate-800' : 'bg-white'
          } shadow-lg border-2 border-dashed ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}>
            <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
            <p className={`text-lg font-medium ${
              isDarkMode ? 'text-gray-400' : 'text-gray-600'
            }`}>
              Loading tasks...
            </p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className={`text-center py-16 rounded-xl ${
            isDarkMode ? 'bg-slate-800' : 'bg-white'
          } shadow-lg border-2 border-dashed ${
            isDarkMode ? 'border-slate-600' : 'border-gray-300'
          }`}>
            <div className="flex flex-col items-center gap-4">
              <div className={`w-24 h-24 rounded-full ${
                isDarkMode ? 'bg-slate-700' : 'bg-gray-100'
              } flex items-center justify-center`}>
                <svg className={`w-12 h-12 ${isDarkMode ? 'text-gray-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <div>
                <p className={`text-xl font-semibold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                  {searchTerm || filterStatus !== 'all' || selectedCategoryId !== 'all' 
                    ? 'No tasks match your filters' 
                    : 'No tasks assigned for checking'}
                </p>
                <p className={`text-sm mt-2 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                  {searchTerm || filterStatus !== 'all' || selectedCategoryId !== 'all' 
                    ? 'Try adjusting your search or filters' 
                    : 'Tasks will appear here when assigned to you'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className={`text-sm ${isDarkMode ? 'text-gray-400' : 'text-gray-600'} mb-2`}>
              Showing <span className="font-semibold">{filteredTasks.length}</span> {filteredTasks.length === 1 ? 'task' : 'tasks'}
            </div>
            
            {filteredTasks.map(task => (
              <TaskCard key={task.id} task={task} />
            ))}
          </>
        )}
      </div>

      {/* Review Modal */}
      {showReviewModal && taskForReview && (
        <TaskReviewModal
          task={taskForReview}
          onApprove={handleApproveTask}
          onRequireRevision={handleRequireRevision}
          onCancel={() => {
            setShowReviewModal(false);
            setTaskForReview(null);
          }}
          isDarkMode={isDarkMode}
        />
      )}
    </div>
  );
};

export default CheckerTaskList;

