// services/doubtService.js - Manage category doubt forms, doubt threads, and FAQs

const STORAGE_KEYS = {
  FORMS: 'doubtForms',
  THREADS: 'doubtThreads',
  FAQS: 'doubtFaqs'
};

const memoryStore = {
  [STORAGE_KEYS.FORMS]: {},
  [STORAGE_KEYS.THREADS]: {},
  [STORAGE_KEYS.FAQS]: {}
};

const isStorageAvailable = () => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch (error) {
    return false;
  }
};

const DEFAULT_FORM = {
  id: 'default',
  name: 'Default Doubt Form',
  description: 'Standard fields for raising a doubt',
  generalFields: [
    {
      id: 'context',
      label: 'Context or Steps Taken',
      type: 'textarea',
      required: false,
      placeholder: 'Describe what you have done so far'
    },
    {
      id: 'expected',
      label: 'Expected Outcome',
      type: 'textarea',
      required: false,
      placeholder: 'What result were you expecting?'
    }
  ],
  questionFields: [
    {
      id: 'question',
      label: 'Question / Doubt',
      type: 'textarea',
      required: true,
      placeholder: 'What would you like to clarify?'
    },
    {
      id: 'attachment',
      label: 'Attachment (optional)',
      type: 'file',
      required: false,
      placeholder: 'Upload a screenshot / document'
    }
  ],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

const getItem = (key, fallback) => {
  if (!isStorageAvailable()) {
    return memoryStore[key] || fallback;
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (error) {
    console.error(`[doubtService] Failed to read ${key}:`, error);
  }
  return fallback;
};

const setItem = (key, value) => {
  if (!isStorageAvailable()) {
    memoryStore[key] = value;
    return true;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event('doubtsUpdated'));
    return true;
  } catch (error) {
    console.error(`[doubtService] Failed to write ${key}:`, error);
    return false;
  }
};

const ensureDefault = () => {
  const forms = getItem(STORAGE_KEYS.FORMS, {});
  if (!forms || typeof forms !== 'object') {
    const initial = { default: DEFAULT_FORM };
    setItem(STORAGE_KEYS.FORMS, initial);
    return;
  }
  if (!forms.default) {
    forms.default = DEFAULT_FORM;
    setItem(STORAGE_KEYS.FORMS, forms);
  }
};

ensureDefault();

export const DOUBT_STATUS = {
  OPEN: 'open',
  ANSWERED: 'answered',
  CLOSED: 'closed'
};

export const DoubtService = {
  // =====================
  // Form templates
  // =====================
  getAllForms: () => {
    const forms = getItem(STORAGE_KEYS.FORMS, {});
    return Object.values(forms);
  },

  getFormByCategoryId: (categoryId) => {
    const forms = getItem(STORAGE_KEYS.FORMS, {});
    if (!categoryId) {
      return forms.default;
    }

    const matched = Object.values(forms).find((form) =>
      Array.isArray(form.categoryIds)
        ? form.categoryIds.includes(categoryId)
        : form.categoryId === categoryId
    );

    return matched || forms.default;
  },

  saveForm: (formData) => {
    if (!formData?.name) {
      return {
        success: false,
        message: 'Form name is required'
      };
    }

    if (!formData.categoryIds || formData.categoryIds.length === 0) {
      return {
        success: false,
        message: 'At least one category is required'
      };
    }

    const forms = getItem(STORAGE_KEYS.FORMS, {});

    const id = formData.id || `doubtForm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();

    const stored = {
      ...formData,
      id,
      createdAt: formData.createdAt || now,
      updatedAt: now
    };

    forms[id] = stored;
    setItem(STORAGE_KEYS.FORMS, forms);

    return {
      success: true,
      form: stored,
      message: 'Form saved successfully'
    };
  },

  deleteForm: (formId) => {
    if (!formId || formId === 'default') {
      return {
        success: false,
        message: 'Cannot delete default form'
      };
    }

    const forms = getItem(STORAGE_KEYS.FORMS, {});
    if (!forms[formId]) {
      return {
        success: false,
        message: 'Form not found'
      };
    }

    delete forms[formId];
    setItem(STORAGE_KEYS.FORMS, forms);

    return {
      success: true,
      message: 'Form deleted'
    };
  },

  // =====================
  // Doubt threads
  // =====================
  getThreads: () => {
    return getItem(STORAGE_KEYS.THREADS, {});
  },

  getThreadById: (threadId) => {
    const threads = DoubtService.getThreads();
    return threads[threadId] || null;
  },

  getThreadByTaskId: (taskId) => {
    const threads = DoubtService.getThreads();
    return Object.values(threads).filter((thread) => thread.taskId === taskId);
  },

  createThread: ({ taskId, taskTitle, categoryId, raisedBy, formData, questions, generalFields }) => {
    if (!taskId || !raisedBy || !Array.isArray(questions) || questions.length === 0) {
      return {
        success: false,
        message: 'Task, user and at least one question are required'
      };
    }

    const threads = DoubtService.getThreads();
    const threadId = `doubt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();

    const thread = {
      id: threadId,
      taskId,
      taskTitle,
      categoryId,
      raisedBy,
      status: DOUBT_STATUS.OPEN,
      createdAt: now,
      updatedAt: now,
      formData: generalFields || {},
      entries: questions.map((question, index) => ({
        id: `${threadId}_q_${index}`,
        type: 'question',
        text: question.question,
        attachment: question.attachment || null,
        createdBy: raisedBy,
        createdAt: now,
        metadata: question.metadata || {}
      })),
      audit: [
        {
          id: `${threadId}_audit_init`,
          action: 'created',
          details: 'Doubt raised by doer',
          timestamp: now,
          actor: raisedBy
        }
      ]
    };

    threads[threadId] = thread;
    setItem(STORAGE_KEYS.THREADS, threads);

    return {
      success: true,
      thread,
      message: 'Doubt raised successfully'
    };
  },

  appendAnswer: ({ threadId, answers, answeredBy }) => {
    const threads = DoubtService.getThreads();
    const thread = threads[threadId];

    if (!thread) {
      return {
        success: false,
        message: 'Doubt thread not found'
      };
    }

    const now = new Date().toISOString();
    const entries = answers.map((answer, index) => ({
      id: `${threadId}_a_${Date.now()}_${index}`,
      type: 'answer',
      text: answer.answer,
      attachment: answer.attachment || null,
      createdBy: answeredBy,
      createdAt: now,
      metadata: answer.metadata || {}
    }));

    thread.entries = [...thread.entries, ...entries];
    thread.status = answers.some((ans) => ans.followUpRequired) ? DOUBT_STATUS.OPEN : DOUBT_STATUS.ANSWERED;
    thread.updatedAt = now;

    thread.audit = [
      ...(thread.audit || []),
      {
        id: `${threadId}_audit_${Date.now()}`,
        action: 'answered',
        details: 'Team leader responded to doubt',
        timestamp: now,
        actor: answeredBy
      }
    ];

    threads[threadId] = thread;
    setItem(STORAGE_KEYS.THREADS, threads);

    return {
      success: true,
      thread,
      message: 'Answer saved successfully'
    };
  },

  updateThreadStatus: (threadId, status) => {
    const threads = DoubtService.getThreads();
    const thread = threads[threadId];
    if (!thread) {
      return {
        success: false,
        message: 'Doubt thread not found'
      };
    }

    const now = new Date().toISOString();
    thread.status = status;
    thread.updatedAt = now;
    thread.audit = [
      ...(thread.audit || []),
      {
        id: `${threadId}_audit_${Date.now()}`,
        action: 'status_updated',
        details: `Status changed to ${status}`,
        timestamp: now
      }
    ];

    threads[threadId] = thread;
    setItem(STORAGE_KEYS.THREADS, threads);

    return {
      success: true,
      thread
    };
  },

  // =====================
  // FAQs
  // =====================
  getFaqsByCategory: (categoryId) => {
    const faqs = getItem(STORAGE_KEYS.FAQS, {});
    return faqs[categoryId] || [];
  },

  addFaqEntry: (categoryId, { question, answer, createdBy, sourceThreadId }) => {
    if (!categoryId || !question || !answer) {
      return {
        success: false,
        message: 'Category, question and answer are required'
      };
    }

    const faqs = getItem(STORAGE_KEYS.FAQS, {});
    const now = new Date().toISOString();

    const entry = {
      id: `faq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      question,
      answer,
      createdBy,
      sourceThreadId: sourceThreadId || null,
      createdAt: now,
      updatedAt: now,
      active: true
    };

    if (!faqs[categoryId]) {
      faqs[categoryId] = [];
    }

    faqs[categoryId].push(entry);
    setItem(STORAGE_KEYS.FAQS, faqs);

    return {
      success: true,
      faq: entry,
      message: 'FAQ saved'
    };
  },

  updateFaqEntry: (categoryId, faqId, updates) => {
    const faqs = getItem(STORAGE_KEYS.FAQS, {});
    const list = faqs[categoryId];

    if (!list) {
      return {
        success: false,
        message: 'FAQ list not found for this category'
      };
    }

    const index = list.findIndex((faq) => faq.id === faqId);
    if (index === -1) {
      return {
        success: false,
        message: 'FAQ not found'
      };
    }

    list[index] = {
      ...list[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };

    faqs[categoryId] = list;
    setItem(STORAGE_KEYS.FAQS, faqs);

    return {
      success: true,
      faq: list[index],
      message: 'FAQ updated'
    };
  },

  deleteFaqEntry: (categoryId, faqId) => {
    const faqs = getItem(STORAGE_KEYS.FAQS, {});
    const list = faqs[categoryId];

    if (!list) {
      return { success: false, message: 'FAQ list not found' };
    }

    faqs[categoryId] = list.filter((faq) => faq.id !== faqId);
    setItem(STORAGE_KEYS.FAQS, faqs);

    return {
      success: true,
      message: 'FAQ deleted'
    };
  }
};

export default DoubtService;

