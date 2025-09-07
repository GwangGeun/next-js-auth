'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { getGmailMessages, getGmailAttachment } from '@/lib/actions/gmail'
import { parseGmailMessage, truncateText, formatEmailDate } from '@/lib/utils/gmail'

export default function Dashboard() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [gmailMessages, setGmailMessages] = useState<any[]>([])
  const [gmailLoading, setGmailLoading] = useState(false)
  const [gmailError, setGmailError] = useState<string | null>(null)

  // console.log(session, status)

  const handleDownloadAttachment = async (messageId: string, attachmentId: string, filename: string) => {
    try {
      const result = await getGmailAttachment(messageId, attachmentId)
      if (result.success && result.data) {
        // Decode base64 data and create download
        const base64 = result.data.data.replace(/-/g, '+').replace(/_/g, '/') // Note: base64 to be sent to LLM
        const binaryData = atob(base64)

        const bytes = new Uint8Array(binaryData.length)
        for (let i = 0; i < binaryData.length; i++) {
          bytes[i] = binaryData.charCodeAt(i)
        }
        const blob = new Blob([bytes])
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.style.display = 'none'
        a.href = url
        a.download = filename
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        console.error('Failed to download attachment:', result.error)
      }
    } catch (error) {
      console.error('Error downloading attachment:', error)
    }
  }

  const handleAccessGmail = async () => {
    setGmailLoading(true)
    setGmailError(null)
    
    try {
      const result = await getGmailMessages()
      
      if (result.success && result.data) {
        setGmailMessages(result.data)
      } else {
        setGmailError(result.error || 'Failed to fetch Gmail messages')
      }
    } catch (error) {
      setGmailError('An unexpected error occurred')
      console.error('Gmail error:', error)
    } finally {
      setGmailLoading(false)
    }
  }

  useEffect(() => {
    if (status === 'loading') return // Still loading

    if (!session) {
      router.push('/') // Redirect to home if not authenticated
      return
    }
  }, [session, status, router])

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Loading...</p>
      </div>
    )
  }

  if (!session) {
    return null // Don't render anything while redirecting
  }

  return (
    <div className="container mx-auto p-8">
      <div className="max-w-4xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-2">Welcome back, {session.user?.name}!</p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-md border">
            <h2 className="text-xl font-semibold mb-3">Profile Info</h2>
            <div className="space-y-2">
              <p><span className="font-medium">Name:</span> {session.user?.name}</p>
              <p><span className="font-medium">Email:</span> {session.user?.email}</p>
              {session.user?.image && (
                <div>
                  <span className="font-medium">Profile Picture:</span>
                  <img
                    src={session.user.image}
                    alt="Profile"
                    className="w-12 h-12 rounded-full mt-2"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-md border">
            <h2 className="text-xl font-semibold mb-3">Gmail Access</h2>
            <div className="space-y-3">
              <p className="text-sm text-gray-600">
                Your account has Gmail permissions enabled.
              </p>
              <button 
                onClick={handleAccessGmail}
                disabled={gmailLoading}
                className="w-full bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed"
              >
                {gmailLoading ? 'Loading...' : 'Access Gmail'}
              </button>
              {gmailError && (
                <p className="text-red-600 text-sm mt-2">{gmailError}</p>
              )}
              {gmailMessages.length > 0 && (
                <p className="text-green-600 text-sm mt-2">
                  Loaded {gmailMessages.length} messages
                </p>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-md border">
            <h2 className="text-xl font-semibold mb-3">Account Settings</h2>
            <div className="space-y-3">
              <button className="w-full bg-gray-600 text-white py-2 px-4 rounded hover:bg-gray-700">
                Manage Account
              </button>
              <button 
                onClick={() => router.push('/')}
                className="w-full bg-green-600 text-white py-2 px-4 rounded hover:bg-green-700"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>

        {gmailMessages.length > 0 && (
          <div className="mt-8 bg-white p-6 rounded-lg shadow-md border">
            <h2 className="text-xl font-semibold mb-3">Gmail Messages</h2>
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {gmailMessages.map((message, index) => {
                const parsedEmail = parseGmailMessage(message)
                
                return (
                  <div key={parsedEmail.id || index} className="p-4 bg-gray-50 rounded border">
                    <div className="space-y-2">
                      <div>
                        <h3 className="font-semibold text-lg text-gray-800">{parsedEmail.subject}</h3>
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p><span className="font-medium">From:</span> {parsedEmail.from}</p>
                        <p><span className="font-medium">Date:</span> {formatEmailDate(parsedEmail.date)}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">Content Types:</span>
                          {parsedEmail.contentTypes.map((type, idx) => (
                            <span 
                              key={idx}
                              className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800"
                            >
                              {type}
                            </span>
                          ))}
                          {parsedEmail.hasAttachments && (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-green-100 text-green-800">
                              📎 Attachments
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500"><span className="font-medium">ID:</span> {parsedEmail.id}</p>
                      </div>
                      <div className="mt-3 p-3 bg-white rounded border">
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">
                          {truncateText(parsedEmail.body, 300)}
                        </p>
                      </div>
                      
                      {parsedEmail.attachments.length > 0 && (
                        <div className="mt-3 p-3 bg-blue-50 rounded border border-blue-200">
                          <h4 className="text-sm font-medium text-blue-900 mb-2">
                            📎 Attachments ({parsedEmail.attachments.length})
                          </h4>
                          <div className="space-y-2">
                            {parsedEmail.attachments.map((attachment, attIdx) => (
                              <div key={attachment.id} className="flex items-center justify-between p-2 bg-white rounded border">
                                <div className="flex-1">
                                  <p className="text-sm font-medium text-gray-900">{attachment.filename}</p>
                                  <p className="text-xs text-gray-500">
                                    {attachment.mimeType} • {(attachment.size / 1024).toFixed(1)} KB
                                  </p>
                                </div>
                                <button
                                  onClick={() => handleDownloadAttachment(parsedEmail.id, attachment.id, attachment.filename)}
                                  className="ml-2 px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
                                >
                                  Download
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="mt-8 bg-gray-50 p-6 rounded-lg">
          <h2 className="text-xl font-semibold mb-3">Recent Activity</h2>
          <p className="text-gray-600">
            {gmailMessages.length > 0 
              ? `Successfully loaded ${gmailMessages.length} Gmail messages` 
              : 'No recent activity to display.'
            }
          </p>
        </div>
      </div>
    </div>
  )
}