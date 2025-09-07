export interface GmailMessage {
  id: string
  payload?: {
    headers?: Array<{ name: string; value: string }>
    body?: { data?: string; size?: number }
    parts?: Array<{
      mimeType: string
      body?: {
        data?: string
        size?: number
        attachmentId?: string
      }
      parts?: Array<{
        body?: {
          data?: string
          size?: number
        }
        mimeType?: string,
        headers?: Array<{ name: string; value: string }>,
        partId?: string
      }>
      headers?: Array<{ name: string; value: string }>
    }>
  }
}

export interface Attachment {
  id: string
  filename: string
  mimeType: string
  size: number
}

export interface ParsedEmail {
  id: string
  subject: string
  from: string
  date: string
  body: string
  contentTypes: string[]
  hasAttachments: boolean
  attachments: Attachment[]
}

export function parseGmailMessage(message: GmailMessage): ParsedEmail {
  const headers = message.payload?.headers || []

  console.log("====== msg ======")
  console.dir(message)

  // Extract header information
  const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject'
  const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender'
  const date = headers.find(h => h.name === 'Date')?.value || 'Unknown Date'

  // Extract and decode email body
  const body = extractEmailBody(message)

  // Analyze content types and attachments
  const contentAnalysis = analyzeEmailContent(message)
  const attachments = extractAttachments(message)

  return {
    id: message.id,
    subject,
    from,
    date,
    body,
    contentTypes: contentAnalysis.contentTypes,
    hasAttachments: contentAnalysis.hasAttachments,
    attachments
  }
}

export function extractEmailBody(message: GmailMessage): string {
  const textParts: string[] = []

  try {
    // Handle simple messages (single part)
    if (message.payload?.body?.data) {
      return decodeBase64Url(message.payload.body.data)
    }

    // Handle multipart messages - collect all parts to process
    if (message.payload?.parts) {
      const allParts: any[] = []
      
      // Flatten all parts into a single array
      for (const part of message.payload.parts) {
        allParts.push(part)
        
        // Add nested parts if they exist
        if (part.parts && part.parts.length > 0) {
          allParts.push(...part.parts)
        }
      }

      // Extract text from all text/plain parts
      for (const part of allParts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          try {
            textParts.push(decodeBase64Url(part.body.data))
          } catch (error) {
            console.warn('Failed to decode text part:', error)
          }
        }
      }
    }

    return textParts.length > 0 ? textParts.join('\n') : 'No content available'
  } catch (error) {
    console.error('Error extracting email body:', error)
    return 'Unable to decode message content'
  }
}

export function decodeBase64Url(encodedData: string): string {
  try {
    // Convert Base64URL to Base64
    const base64 = encodedData.replace(/-/g, '+').replace(/_/g, '/')

    // Decode Base64 to text
    return atob(base64)
  } catch (error) {
    throw new Error('Failed to decode Base64URL data')
  }
}

export function truncateText(text: string, maxLength: number = 300): string {
  if (text.length <= maxLength) {
    return text
  }

  return text.substring(0, maxLength) + '...'
}

export function analyzeEmailContent(message: GmailMessage): {
  contentTypes: string[]
  hasAttachments: boolean
} {
  const contentTypes = new Set<string>()
  let hasAttachments = false

  // Check if message has parts (multipart)
  if (message.payload?.parts && message.payload.parts.length > 0) {
    message.payload.parts.forEach(part => {
      if (part.mimeType) {
        // Categorize MIME types into readable formats
        const readableType = getMimeTypeCategory(part.mimeType)
        contentTypes.add(readableType)

        // Check for actual attachments (not inline content)
        if (isActualAttachment(part)) {
          hasAttachments = true
        }
      }
    })
  } else if (message.payload?.body?.data) {
    // Simple message - check the main payload mimeType
    const mimeType = message.payload?.headers?.find(h => h.name === 'Content-Type')?.value || 'text/plain'
    const readableType = getMimeTypeCategory(mimeType.split(';')[0].trim())
    contentTypes.add(readableType)
  }

  return {
    contentTypes: Array.from(contentTypes),
    hasAttachments
  }
}

function isActualAttachment(part: any): boolean {
  // Gmail API's definitive way: if it has an attachmentId, it's an attachment
  if (part.body?.attachmentId) {
    return true
  }

  // Legacy fallback for cases where attachmentId might not be present
  // Text content is never an attachment
  if (part.mimeType?.startsWith('text/')) {
    return false
  }

  // Check Content-Disposition header for explicit attachment designation
  const disposition = part.headers?.find((h: any) =>
    h.name.toLowerCase() === 'content-disposition'
  )?.value?.toLowerCase() || ''

  // Explicitly marked as attachment
  if (disposition.includes('attachment')) {
    return true
  }

  // If explicitly marked as inline, it's not an attachment
  if (disposition.includes('inline')) {
    return false
  }

  // If no attachmentId and no clear disposition, probably not an attachment
  return false
}

function getMimeTypeCategory(mimeType: string): string {
  switch (true) {
    case mimeType.includes('text/plain'):
      return 'Text'
    case mimeType.includes('text/html'):
      return 'HTML'
    case mimeType.includes('image/'):
      return `Image (${mimeType.split('/')[1].toUpperCase()})`
    case mimeType.includes('application/pdf'):
      return 'PDF'
    case mimeType.includes('application/json'):
      return 'JSON'
    case mimeType.includes('application/xml'):
      return 'XML'
    case mimeType.includes('application/'):
      return `Document (${mimeType.split('/')[1].toUpperCase()})`
    case mimeType.includes('video/'):
      return `Video (${mimeType.split('/')[1].toUpperCase()})`
    case mimeType.includes('audio/'):
      return `Audio (${mimeType.split('/')[1].toUpperCase()})`
    case mimeType.includes('multipart/'):
      return 'Multipart'
    default:
      return mimeType || 'Unknown'
  }
}

export function extractAttachments(message: GmailMessage): Attachment[] {
  const attachments: Attachment[] = []

  if (!message.payload?.parts) {
    return attachments
  }

  // Flatten all parts to find attachments
  const allParts: any[] = []
  for (const part of message.payload.parts) {
    allParts.push(part)
    if (part.parts && part.parts.length > 0) {
      allParts.push(...part.parts)
    }
  }

  // Extract attachment info
  for (const part of allParts) {
    if (part.body?.attachmentId) {
      // Get filename from headers
      const filename = getAttachmentFilename(part)
      
      attachments.push({
        id: part.body.attachmentId,
        filename,
        mimeType: part.mimeType || 'application/octet-stream',
        size: part.body.size || 0
      })
    }
  }

  return attachments
}

function getAttachmentFilename(part: any): string {
  // Try Content-Disposition header first
  const disposition = part.headers?.find((h: any) => 
    h.name.toLowerCase() === 'content-disposition'
  )?.value || ''
  
  const filenameMatch = disposition.match(/filename[*]?=['"]?([^'";\r\n]+)/)
  if (filenameMatch) {
    return filenameMatch[1]
  }

  // Try Content-Type header
  const contentType = part.headers?.find((h: any) => 
    h.name.toLowerCase() === 'content-type'
  )?.value || ''
  
  const nameMatch = contentType.match(/name[*]?=['"]?([^'";\r\n]+)/)
  if (nameMatch) {
    return nameMatch[1]
  }

  // Default filename based on MIME type
  const extension = getMimeTypeExtension(part.mimeType || '')
  return `attachment${extension}`
}

function getMimeTypeExtension(mimeType: string): string {
  const extensions: { [key: string]: string } = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'application/pdf': '.pdf',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.ms-excel': '.xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'text/plain': '.txt',
    'application/json': '.json',
    'application/xml': '.xml',
  }
  
  return extensions[mimeType] || ''
}

export function formatEmailDate(dateString: string): string {
  try {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch (error) {
    return dateString
  }
}