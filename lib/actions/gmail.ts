'use server'

import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function getGmailMessages() {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.accessToken) {
      return { 
        success: false, 
        error: 'No access token available. Please sign in again.' 
      }
    }

    if (session.error === 'RefreshAccessTokenError') {
      return { 
        success: false, 
        error: 'Authentication expired. Please sign in again.' 
      }
    }

    // First, get the list of message IDs
    const listResponse = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10',
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    )

    if (!listResponse.ok) {
      if (listResponse.status === 401) {
        return { 
          success: false, 
          error: 'Gmail access unauthorized. Please sign in again.' 
        }
      }
      
      throw new Error(`Gmail API error: ${listResponse.status} ${listResponse.statusText}`)
    }

    const listData = await listResponse.json()
    const messageIds = listData.messages || []

    // Fetch full details for each message
    const detailedMessages = await Promise.all(
      messageIds.slice(0, 5).map(async (msg: any) => { // Limit to 5 for performance
        const detailResponse = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`,
          {
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              'Content-Type': 'application/json',
            },
          }
        )
        
        if (detailResponse.ok) {
          return await detailResponse.json()
        }
        return null
      })
    )
    
    return {
      success: true,
      data: detailedMessages.filter(msg => msg !== null),
    }
  } catch (error) {
    console.error('Error fetching Gmail messages:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch Gmail messages',
    }
  }
}

export async function getGmailMessage(messageId: string) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.accessToken) {
      return { 
        success: false, 
        error: 'No access token available. Please sign in again.' 
      }
    }

    if (session.error === 'RefreshAccessTokenError') {
      return { 
        success: false, 
        error: 'Authentication expired. Please sign in again.' 
      }
    }

    const response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}`,
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    )

    if (!response.ok) {
      if (response.status === 401) {
        return { 
          success: false, 
          error: 'Gmail access unauthorized. Please sign in again.' 
        }
      }
      
      throw new Error(`Gmail API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    
    return {
      success: true,
      data,
    }
  } catch (error) {
    console.error('Error fetching Gmail message:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch Gmail message',
    }
  }
}

export async function getGmailAttachment(messageId: string, attachmentId: string) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.accessToken) {
      return { 
        success: false, 
        error: 'No access token available. Please sign in again.' 
      }
    }

    if (session.error === 'RefreshAccessTokenError') {
      return { 
        success: false, 
        error: 'Authentication expired. Please sign in again.' 
      }
    }

    const response = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/attachments/${attachmentId}`,
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    )

    if (!response.ok) {
      if (response.status === 401) {
        return { 
          success: false, 
          error: 'Gmail access unauthorized. Please sign in again.' 
        }
      }
      
      throw new Error(`Gmail API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    
    return {
      success: true,
      data,
    }
  } catch (error) {
    console.error('Error fetching Gmail attachment:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch Gmail attachment',
    }
  }
}

export async function getGmailProfile() {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.accessToken) {
      return { 
        success: false, 
        error: 'No access token available. Please sign in again.' 
      }
    }

    if (session.error === 'RefreshAccessTokenError') {
      return { 
        success: false, 
        error: 'Authentication expired. Please sign in again.' 
      }
    }

    const response = await fetch(
      'https://gmail.googleapis.com/gmail/v1/profile',
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    )

    if (!response.ok) {
      if (response.status === 401) {
        return { 
          success: false, 
          error: 'Gmail access unauthorized. Please sign in again.' 
        }
      }
      
      throw new Error(`Gmail API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    
    return {
      success: true,
      data,
    }
  } catch (error) {
    console.error('Error fetching Gmail profile:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch Gmail profile',
    }
  }
}