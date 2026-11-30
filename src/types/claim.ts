export type ClaimStatus = 'new' | 'review' | 'approved' | 'rejected'
export type ClaimCategory = 'Авто' | 'Имущество' | 'Здоровье'

export interface Claim {
  id: string
  number: string
  title: string
  category: ClaimCategory
  status: ClaimStatus
  amount: number
  createdAt: string
  customer: string
  description: string
  assignedTo: string
  priority: 'Обычный' | 'Высокий'
}

export interface CreateClaimInput {
  title: string
  category: ClaimCategory
  amount: number
  customer: string
  description: string
}

export interface NotificationItem {
  id: string
  claimId: string
  message: string
  createdAt: string
  read: boolean
}

export type UpdateClaimInput = CreateClaimInput
