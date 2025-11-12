const express = require('express');
const { verifyFirebaseToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { getFirestore, getStorage } = require('../config/firebase');
const multer = require('multer');

// Helper function to generate accessible URL for a file
const generateAccessibleUrl = async (fileUrl, storage) => {
  try {
    // First, test if the public URL is accessible
    const testResponse = await fetch(fileUrl, { method: 'HEAD' });
    if (testResponse.ok) {
      return fileUrl; // Public URL works
    }
  } catch (error) {
    // Public URL not accessible, try to generate signed URL
  }
  
  try {
    // Extract file path from URL
    const match = fileUrl.match(/storage\.googleapis\.com\/([^\/]+)\/(.+)/);
    if (match && match[2]) {
      const filePath = decodeURIComponent(match[2]);
      const bucket = storage.bucket();
      const file = bucket.file(filePath);
      
      // Generate signed URL with 1 year expiration
      const [signedUrl] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + 365 * 24 * 60 * 60 * 1000, // 1 year
      });
      
      console.log(`✅ Generated signed URL for: ${filePath}`);
      return signedUrl;
    }
  } catch (error) {
    console.error('❌ Error generating signed URL:', error);
  }
  
  // If all else fails, return the original URL
  return fileUrl;
};
const path = require('path');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit per file
    files: 4 // Maximum 4 files
  },
  fileFilter: (req, file, cb) => {
    // Allow images and documents
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|txt/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images and documents are allowed!'));
    }
  }
});

/**
 * @route   GET /api/announcements
 * @desc    Get all announcements (requires authentication)
 * @access  Private
 */
router.get('/', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const db = getFirestore();
    const announcementsRef = db.collection('announcements');
    
    // Check if this is an admin request (includeAll parameter bypasses time filtering)
    const includeAll = req.query.includeAll === 'true';
    
    // Query announcements ordered by dateCreated (newest first)
    const query = announcementsRef.orderBy('dateCreated', 'desc').limit(10);
    const snapshot = await query.get();

    if (snapshot.empty) {
      return res.status(200).json({
        success: true,
        announcements: [],
        message: 'No announcements found'
      });
    }

    const announcements = [];
    const now = new Date();
    
    // Process each announcement
    for (const doc of snapshot.docs) {
      const data = doc.data();
      
      // Use authorName if available, otherwise fall back to postedBy
      const authorName = data.authorName || data.postedBy || 'Unknown';
      
      // Convert Firestore timestamps to Date objects
      let dateCreated = data.dateCreated;
      let lastModified = data.lastModified;
      
      try {
        if (data.dateCreated && typeof data.dateCreated.toDate === 'function') {
          dateCreated = data.dateCreated.toDate();
        }
        if (data.lastModified && typeof data.lastModified.toDate === 'function') {
          lastModified = data.lastModified.toDate();
        }
      } catch (error) {
        console.error('Error converting timestamps:', error);
      }

      // Generate accessible URLs for attachments
      const storage = getStorage();
      const attachments = data.attachments || [];
      const accessibleAttachments = [];
      
      for (const attachment of attachments) {
        try {
          const accessibleUrl = await generateAccessibleUrl(attachment.url, storage);
          accessibleAttachments.push({
            ...attachment,
            url: accessibleUrl
          });
        } catch (error) {
          console.error('Error generating accessible URL for attachment:', error);
          accessibleAttachments.push(attachment); // Use original URL as fallback
        }
      }
      
      const announcementObj = {
        id: doc.id,
        title: data.announcementTitle,
        content: data.announcementContent,
        attachments: accessibleAttachments,
        images: accessibleAttachments, // Keep for backward compatibility
        dateCreated: dateCreated,
        lastModified: lastModified,
        postedBy: data.postedBy,
        authorName: authorName,
        scheduleType: data.scheduleType || 'immediate',
        scheduledStartDate: data.scheduledStartDate || '',
        scheduledStartTime: data.scheduledStartTime || '',
        scheduledEndDate: data.scheduledEndDate || '',
        scheduledEndTime: data.scheduledEndTime || '',
        isPinned: data.isPinned || false
      };
      
      // Filter based on schedule type and time (unless includeAll is true for admins)
      let shouldInclude = includeAll; // Admins see all announcements
      
      if (!includeAll) {
        // Apply time-based filtering for regular users
        if (data.scheduleType === 'hidden') {
          // Hidden announcements are never shown to regular users
          shouldInclude = false;
        } else if (data.scheduleType === 'permanent') {
          // Always show permanent announcements
          shouldInclude = true;
        } else if (data.scheduleType === 'immediate') {
          // Show immediate announcements for 1 week from start date/time
          if (data.scheduledStartDate && data.scheduledStartTime) {
            const startDateTime = new Date(`${data.scheduledStartDate}T${data.scheduledStartTime}`);
            const oneWeekLater = new Date(startDateTime.getTime() + 7 * 24 * 60 * 60 * 1000);
            shouldInclude = now >= startDateTime && now <= oneWeekLater;
          } else {
            // Fallback: use creation date if no start date set
            const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            shouldInclude = dateCreated >= oneWeekAgo;
          }
        } else if (data.scheduleType === 'scheduled') {
          // Check if current time is within the scheduled range
          if (data.scheduledStartDate && data.scheduledStartTime) {
            const startDateTime = new Date(`${data.scheduledStartDate}T${data.scheduledStartTime}`);
            
            // Check if we've reached the start time
            if (now >= startDateTime) {
              // If end date/time is set, check if we're still within range
              if (data.scheduledEndDate && data.scheduledEndTime) {
                const endDateTime = new Date(`${data.scheduledEndDate}T${data.scheduledEndTime}`);
                shouldInclude = now <= endDateTime;
              } else {
                // No end date, show indefinitely after start
                shouldInclude = true;
              }
            }
          }
        }
      }
      
      if (shouldInclude) {
        announcements.push(announcementObj);
      }
    }

    res.status(200).json({
      success: true,
      announcements,
      count: announcements.length,
      user: {
        uid: req.user.uid,
        email: req.user.email
      }
    });

  } catch (error) {
    console.error('Error fetching announcements:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch announcements',
      error: error.message
    });
  }
}));

/**
 * @route   GET /api/announcements/:id
 * @desc    Get a specific announcement by ID (requires authentication)
 * @access  Private
 */
router.get('/:id', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const db = getFirestore();
    
    const doc = await db.collection('announcements').doc(id).get();
    
    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found'
      });
    }

    const data = doc.data();
    
    // Use authorName if available, otherwise fall back to postedBy
    const authorName = data.authorName || data.postedBy || 'Unknown';
    
    // Convert Firestore timestamps to Date objects
    let dateCreated = data.dateCreated;
    let lastModified = data.lastModified;
    
    try {
      if (data.dateCreated && typeof data.dateCreated.toDate === 'function') {
        dateCreated = data.dateCreated.toDate();
      }
      if (data.lastModified && typeof data.lastModified.toDate === 'function') {
        lastModified = data.lastModified.toDate();
      }
    } catch (error) {
      console.error('Error converting timestamps:', error);
    }

    // Generate accessible URLs for attachments
    const storage = getStorage();
    const attachments = data.attachments || [];
    const accessibleAttachments = [];
    
    for (const attachment of attachments) {
      try {
        const accessibleUrl = await generateAccessibleUrl(attachment.url, storage);
        accessibleAttachments.push({
          ...attachment,
          url: accessibleUrl
        });
      } catch (error) {
        console.error('Error generating accessible URL for attachment:', error);
        accessibleAttachments.push(attachment); // Use original URL as fallback
      }
    }
    
    const announcement = {
      id: doc.id,
      title: data.announcementTitle,
      content: data.announcementContent,
      attachments: accessibleAttachments,
      images: accessibleAttachments, // Keep for backward compatibility
      dateCreated: dateCreated,
      lastModified: lastModified,
      postedBy: data.postedBy,
      authorName: authorName,
      scheduleType: data.scheduleType || 'immediate',
      scheduledStartDate: data.scheduledStartDate || '',
      scheduledStartTime: data.scheduledStartTime || '',
      scheduledEndDate: data.scheduledEndDate || '',
      scheduledEndTime: data.scheduledEndTime || '',
      isPinned: data.isPinned || false
    };

    res.status(200).json({
      success: true,
      announcement,
      user: {
        uid: req.user.uid,
        email: req.user.email
      }
    });

  } catch (error) {
    console.error('Error fetching announcement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch announcement',
      error: error.message
    });
  }
}));

/**
 * @route   POST /api/announcements
 * @desc    Create a new announcement with file uploads (requires authentication - admin only)
 * @access  Private (Admin)
 */
router.post('/', verifyFirebaseToken, upload.array('attachments', 4), asyncHandler(async (req, res) => {
  try {
    const { announcementTitle, announcementContent, scheduleType, scheduledStartDate, scheduledStartTime, scheduledEndDate, scheduledEndTime, isPinned } = req.body;
    const files = req.files || [];

    if (!announcementTitle || !announcementContent) {
      return res.status(400).json({
        success: false,
        message: 'Announcement title and content are required'
      });
    }

    if (files.length > 4) {
      return res.status(400).json({
        success: false,
        message: 'Maximum 4 files allowed'
      });
    }

    const db = getFirestore();
    const storage = getStorage();
    const now = new Date();
    
    // Upload files to Firebase Storage
    const uploadedFiles = [];
    
    for (const file of files) {
      try {
        const fileName = `${Date.now()}_${file.originalname}`;
        const filePath = `announcementsAttachments/${fileName}`;
        const bucket = storage.bucket();
        const fileUpload = bucket.file(filePath);
        
        const stream = fileUpload.createWriteStream({
          metadata: {
            contentType: file.mimetype,
            metadata: {
              originalName: file.originalname,
              uploadedBy: req.user.uid
            }
          }
        });

        await new Promise((resolve, reject) => {
          stream.on('error', reject);
          stream.on('finish', resolve);
          stream.end(file.buffer);
        });

        // Make file publicly accessible
        try {
          await fileUpload.makePublic();
          console.log(`✅ File made public: ${filePath}`);
        } catch (makePublicError) {
          console.error('❌ Error making file public:', makePublicError);
          // Continue anyway - the file might still be accessible
        }
        
        // Generate accessible URL
        let publicUrl;
        try {
          // Try public URL first
          publicUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;
          
          // Test if the public URL is accessible by making a HEAD request
          const testResponse = await fetch(publicUrl, { method: 'HEAD' });
          if (!testResponse.ok) {
            console.warn(`⚠️ Public URL not accessible, generating signed URL for: ${filePath}`);
            // Generate signed URL with 1 year expiration
            const [signedUrl] = await fileUpload.getSignedUrl({
              action: 'read',
              expires: Date.now() + 365 * 24 * 60 * 60 * 1000, // 1 year
            });
            publicUrl = signedUrl;
          }
        } catch (urlError) {
          console.error('❌ Error generating file URL:', urlError);
          // Fallback to signed URL
          try {
            const [signedUrl] = await fileUpload.getSignedUrl({
              action: 'read',
              expires: Date.now() + 365 * 24 * 60 * 60 * 1000, // 1 year
            });
            publicUrl = signedUrl;
          } catch (signedUrlError) {
            console.error('❌ Error generating signed URL:', signedUrlError);
            throw new Error('Failed to generate accessible file URL');
          }
        }
        
        uploadedFiles.push({
          name: file.originalname,
          url: publicUrl,
          type: file.mimetype,
          size: file.size
        });
      } catch (uploadError) {
        console.error('Error uploading file:', uploadError);
        // Continue with other files even if one fails
      }
    }
    
    // Get user's full name from the database
    let authorName = 'Unknown';
    try {
      const userDoc = await db.collection('users').doc(req.user.uid).get();
      if (userDoc.exists) {
        const userData = userDoc.data();
        // Combine firstName and lastName if available
        if (userData.firstName && userData.lastName) {
          authorName = `${userData.firstName} ${userData.lastName}`;
        } else if (userData.firstName) {
          authorName = userData.firstName;
        } else if (userData.displayName) {
          authorName = userData.displayName;
        } else {
          authorName = req.user.email || 'Unknown';
        }
      } else {
        authorName = req.user.email || 'Unknown';
      }
    } catch (userError) {
      console.error('Error fetching user data:', userError);
      authorName = req.user.email || 'Unknown';
    }

    const announcementData = {
      announcementTitle,
      announcementContent,
      attachments: uploadedFiles,
      dateCreated: now,
      lastModified: now,
      postedBy: req.user.email || 'Unknown',
      authorName: authorName,
      scheduleType: scheduleType || 'immediate',
      scheduledStartDate: scheduledStartDate || '',
      scheduledStartTime: scheduledStartTime || '',
      scheduledEndDate: scheduledEndDate || '',
      scheduledEndTime: scheduledEndTime || '',
      isPinned: isPinned === 'true' || isPinned === true
    };

    const docRef = await db.collection('announcements').add(announcementData);

    res.status(201).json({
      success: true,
      message: 'Announcement created successfully',
      announcement: {
        id: docRef.id,
        ...announcementData
      }
    });

  } catch (error) {
    console.error('Error creating announcement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create announcement',
      error: error.message
    });
  }
}));

/**
 * @route   PUT /api/announcements/:id
 * @desc    Update an announcement with file uploads (requires authentication - admin only)
 * @access  Private (Admin)
 */
router.put('/:id', verifyFirebaseToken, upload.array('attachments', 4), asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const { announcementTitle, announcementContent, deletedFiles, scheduleType, scheduledStartDate, scheduledStartTime, scheduledEndDate, scheduledEndTime, isPinned } = req.body;
    const files = req.files || [];

    if (!announcementTitle || !announcementContent) {
      return res.status(400).json({
        success: false,
        message: 'Announcement title and content are required'
      });
    }

    if (files.length > 4) {
      return res.status(400).json({
        success: false,
        message: 'Maximum 4 files allowed'
      });
    }

    const db = getFirestore();
    const storage = getStorage();
    const docRef = db.collection('announcements').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found'
      });
    }

    const now = new Date();
    
    // Get existing attachments
    const existingData = doc.data();
    const existingAttachments = existingData.attachments || [];
    
    // Parse deleted files (if provided)
    let filesToDelete = [];
    if (deletedFiles) {
      try {
        filesToDelete = JSON.parse(deletedFiles);
      } catch (error) {
        console.error('Error parsing deletedFiles:', error);
      }
    }
    
    // Remove deleted files from existing attachments
    const remainingAttachments = existingAttachments.filter(attachment => 
      !filesToDelete.some(deletedFile => deletedFile.url === attachment.url)
    );
    
    // Check total attachment limit (remaining + new)
    if (remainingAttachments.length + files.length > 4) {
      return res.status(400).json({
        success: false,
        message: `Maximum 4 attachments allowed. Currently have ${remainingAttachments.length} remaining attachments and trying to add ${files.length} new ones.`
      });
    }
    
    // Delete files from Firebase Storage
    const bucket = storage.bucket();
    for (const deletedFile of filesToDelete) {
      try {
        // Extract file path from URL
        const url = deletedFile.url;
        const match = url.match(/storage\.googleapis\.com\/([^\/]+)\/(.+)/);
        if (match && match[2]) {
          const filePath = decodeURIComponent(match[2]);
          const file = bucket.file(filePath);
          await file.delete();
          console.log(`Successfully deleted file: ${filePath}`);
        }
      } catch (deleteError) {
        console.error('Error deleting file from storage:', deleteError);
        // Continue with other operations even if file deletion fails
      }
    }
    
    // Upload new files to Firebase Storage
    const newUploadedFiles = [];
    
    for (const file of files) {
      try {
        const fileName = `${Date.now()}_${file.originalname}`;
        const filePath = `announcementsAttachments/${fileName}`;
        const bucket = storage.bucket();
        const fileUpload = bucket.file(filePath);
        
        const stream = fileUpload.createWriteStream({
          metadata: {
            contentType: file.mimetype,
            metadata: {
              originalName: file.originalname,
              uploadedBy: req.user.uid
            }
          }
        });

        await new Promise((resolve, reject) => {
          stream.on('error', reject);
          stream.on('finish', resolve);
          stream.end(file.buffer);
        });

        // Make file publicly accessible
        try {
          await fileUpload.makePublic();
          console.log(`✅ File made public: ${filePath}`);
        } catch (makePublicError) {
          console.error('❌ Error making file public:', makePublicError);
          // Continue anyway - the file might still be accessible
        }
        
        // Generate accessible URL
        let publicUrl;
        try {
          // Try public URL first
          publicUrl = `https://storage.googleapis.com/${bucket.name}/${filePath}`;
          
          // Test if the public URL is accessible by making a HEAD request
          const testResponse = await fetch(publicUrl, { method: 'HEAD' });
          if (!testResponse.ok) {
            console.warn(`⚠️ Public URL not accessible, generating signed URL for: ${filePath}`);
            // Generate signed URL with 1 year expiration
            const [signedUrl] = await fileUpload.getSignedUrl({
              action: 'read',
              expires: Date.now() + 365 * 24 * 60 * 60 * 1000, // 1 year
            });
            publicUrl = signedUrl;
          }
        } catch (urlError) {
          console.error('❌ Error generating file URL:', urlError);
          // Fallback to signed URL
          try {
            const [signedUrl] = await fileUpload.getSignedUrl({
              action: 'read',
              expires: Date.now() + 365 * 24 * 60 * 60 * 1000, // 1 year
            });
            publicUrl = signedUrl;
          } catch (signedUrlError) {
            console.error('❌ Error generating signed URL:', signedUrlError);
            throw new Error('Failed to generate accessible file URL');
          }
        }
        
        newUploadedFiles.push({
          name: file.originalname,
          url: publicUrl,
          type: file.mimetype,
          size: file.size
        });
      } catch (uploadError) {
        console.error('Error uploading file:', uploadError);
        // Continue with other files even if one fails
      }
    }

    // Combine remaining attachments with new ones
    const allAttachments = [...remainingAttachments, ...newUploadedFiles];

    const updateData = {
      announcementTitle,
      announcementContent,
      attachments: allAttachments,
      lastModified: now,
      scheduleType: scheduleType || 'immediate',
      scheduledStartDate: scheduledStartDate || '',
      scheduledStartTime: scheduledStartTime || '',
      scheduledEndDate: scheduledEndDate || '',
      scheduledEndTime: scheduledEndTime || '',
      isPinned: isPinned === 'true' || isPinned === true
    };

    await docRef.update(updateData);

    res.status(200).json({
      success: true,
      message: 'Announcement updated successfully',
      id,
      announcement: {
        id,
        ...updateData
      }
    });

  } catch (error) {
    console.error('Error updating announcement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update announcement',
      error: error.message
    });
  }
}));

/**
 * @route   DELETE /api/announcements/:id
 * @desc    Delete an announcement (requires authentication - admin only)
 * @access  Private (Admin)
 */
router.delete('/:id', verifyFirebaseToken, asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const db = getFirestore();
    
    const docRef = db.collection('announcements').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Announcement not found'
      });
    }

    await docRef.delete();

    res.status(200).json({
      success: true,
      message: 'Announcement deleted successfully',
      id
    });

  } catch (error) {
    console.error('Error deleting announcement:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete announcement',
      error: error.message
    });
  }
}));

module.exports = router;
