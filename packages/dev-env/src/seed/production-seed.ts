import { AtpAgent } from '@atproto/api'
import { SeedClient } from './client'
import { TestNetwork } from '../network'

export interface ProductionSeedConfig {
  adminEmail: string
  adminPassword: string
  adminHandle: string
  adminDisplayName: string
  adminDescription: string
  inviteCode?: string
  sampleUsers?: Array<{
    email: string
    handle: string
    password: string
    displayName: string
    description: string
  }>
  samplePosts?: Array<{
    author: string
    text: string
    images?: string[]
  }>
  sampleFollows?: Array<{
    follower: string
    following: string
  }>
}

export class ProductionSeeder {
  private network: TestNetwork
  private agent: AtpAgent
  private seedClient: SeedClient<TestNetwork>

  constructor(
    network: TestNetwork,
    agent: AtpAgent,
    seedClient: SeedClient<TestNetwork>,
  ) {
    this.network = network
    this.agent = agent
    this.seedClient = seedClient
  }

  static async create(config: {
    pdsUrl: string
    bskyUrl: string
    ozoneUrl: string
    plcUrl: string
    dbUrl: string
  }): Promise<ProductionSeeder> {
    const network = await TestNetwork.create({
      pds: {
        port: new URL(config.pdsUrl).port,
        hostname: new URL(config.pdsUrl).hostname,
        enableDidDocWithSession: true,
      },
      bsky: {
        port: new URL(config.bskyUrl).port,
        publicUrl: config.bskyUrl,
      },
      ozone: {
        port: new URL(config.ozoneUrl).port,
      },
      plc: {
        port: new URL(config.plcUrl).port,
      },
    })

    const agent = new AtpAgent({ service: config.pdsUrl })
    const seedClient = new SeedClient(network, agent)

    return new ProductionSeeder(network, agent, seedClient)
  }

  async seed(config: ProductionSeedConfig): Promise<void> {
    console.log('🌱 Starting production database seeding...')

    try {
      // Create admin account
      console.log('👤 Creating admin account...')
      const adminAccount = await this.createAdminAccount(config)
      console.log(`✅ Admin account created: ${adminAccount.handle}`)

      // Create sample users
      if (config.sampleUsers && config.sampleUsers.length > 0) {
        console.log('👥 Creating sample users...')
        await this.createSampleUsers(config.sampleUsers, config.inviteCode)
        console.log(`✅ Created ${config.sampleUsers.length} sample users`)
      }

      // Create sample content
      if (config.samplePosts && config.samplePosts.length > 0) {
        console.log('📝 Creating sample posts...')
        await this.createSamplePosts(config.samplePosts)
        console.log(`✅ Created ${config.samplePosts.length} sample posts`)
      }

      // Create sample follows
      if (config.sampleFollows && config.sampleFollows.length > 0) {
        console.log('👥 Creating sample follows...')
        await this.createSampleFollows(config.sampleFollows)
        console.log(`✅ Created ${config.sampleFollows.length} sample follows`)
      }

      // Create sample likes and interactions
      console.log('❤️ Creating sample interactions...')
      await this.createSampleInteractions()
      console.log('✅ Created sample interactions')

      // Create sample lists and feeds
      console.log('📋 Creating sample lists and feeds...')
      await this.createSampleListsAndFeeds()
      console.log('✅ Created sample lists and feeds')

      // Create sample labels and moderation data
      console.log('🏷️ Creating sample labels...')
      await this.createSampleLabels()
      console.log('✅ Created sample labels')

      console.log('🎉 Production seeding completed successfully!')
    } catch (error) {
      console.error('❌ Error during production seeding:', error)
      throw error
    }
  }

  private async createAdminAccount(config: ProductionSeedConfig) {
    const adminAccount = await this.seedClient.createAccount('admin', {
      email: config.adminEmail,
      handle: config.adminHandle,
      password: config.adminPassword,
      inviteCode: config.inviteCode,
    })

    await this.seedClient.createProfile(
      adminAccount.did,
      config.adminDisplayName,
      config.adminDescription,
      ['admin', 'verified'],
    )

    // Add admin to ozone service
    if (this.network.ozone) {
      await this.network.ozone.addAdminDid(adminAccount.did)
    }

    return adminAccount
  }

  private async createSampleUsers(
    users: ProductionSeedConfig['sampleUsers'],
    inviteCode?: string,
  ) {
    if (!users) return

    for (const user of users) {
      await this.seedClient.createAccount(user.handle, {
        email: user.email,
        handle: user.handle,
        password: user.password,
        inviteCode,
      })

      await this.seedClient.createProfile(
        this.seedClient.dids[user.handle],
        user.displayName,
        user.description,
      )
    }
  }

  private async createSamplePosts(posts: ProductionSeedConfig['samplePosts']) {
    if (!posts) return

    for (const post of posts) {
      const authorDid = this.seedClient.dids[post.author]
      if (!authorDid) {
        console.warn(`⚠️ Author ${post.author} not found, skipping post`)
        continue
      }

      let images: any[] = []
      if (post.images && post.images.length > 0) {
        for (const imagePath of post.images) {
          try {
            const image = await this.seedClient.uploadFile(
              authorDid,
              imagePath,
              'image/jpeg',
            )
            images.push(image)
          } catch (error) {
            console.warn(`⚠️ Could not upload image ${imagePath}:`, error)
          }
        }
      }

      await this.seedClient.post(authorDid, post.text, undefined, images)
    }
  }

  private async createSampleFollows(follows: ProductionSeedConfig['sampleFollows']) {
    if (!follows) return

    for (const follow of follows) {
      const followerDid = this.seedClient.dids[follow.follower]
      const followingDid = this.seedClient.dids[follow.following]

      if (!followerDid || !followingDid) {
        console.warn(`⚠️ User not found for follow: ${follow.follower} -> ${follow.following}`)
        continue
      }

      await this.seedClient.follow(followerDid, followingDid)
    }
  }

  private async createSampleInteractions() {
    const users = Object.keys(this.seedClient.dids)
    const posts = Object.values(this.seedClient.posts).flat()

    if (users.length < 2 || posts.length === 0) return

    // Create some likes
    for (let i = 0; i < Math.min(10, posts.length); i++) {
      const post = posts[i]
      const randomUser = users[Math.floor(Math.random() * users.length)]
      const userDid = this.seedClient.dids[randomUser]
      
      if (userDid && post) {
        await this.seedClient.like(userDid, post.ref)
      }
    }

    // Create some reposts
    for (let i = 0; i < Math.min(5, posts.length); i++) {
      const post = posts[i]
      const randomUser = users[Math.floor(Math.random() * users.length)]
      const userDid = this.seedClient.dids[randomUser]
      
      if (userDid && post) {
        await this.seedClient.repost(userDid, post.ref)
      }
    }

    // Create some replies
    for (let i = 0; i < Math.min(3, posts.length); i++) {
      const post = posts[i]
      const randomUser = users[Math.floor(Math.random() * users.length)]
      const userDid = this.seedClient.dids[randomUser]
      
      if (userDid && post) {
        await this.seedClient.reply(
          userDid,
          post.ref,
          post.ref,
          `Great post! Thanks for sharing.`,
        )
      }
    }
  }

  private async createSampleListsAndFeeds() {
    const users = Object.keys(this.seedClient.dids)
    if (users.length === 0) return

    const adminDid = this.seedClient.dids['admin']
    if (!adminDid) return

    // Create a moderation list
    const modList = await this.seedClient.createList(
      adminDid,
      'Trusted Users',
      'mod',
    )

    // Add some users to the moderation list
    for (const user of users.slice(1, 4)) {
      const userDid = this.seedClient.dids[user]
      if (userDid) {
        await this.seedClient.addToList(adminDid, userDid, modList)
      }
    }

    // Create a feed generator
    const feedGen = await this.seedClient.createFeedGen(
      adminDid,
      this.network.bsky.ctx.cfg.serverDid,
      'Sample Feed',
    )
  }

  private async createSampleLabels() {
    if (!this.network.bsky) return

    const posts = Object.values(this.seedClient.posts).flat()
    if (posts.length === 0) return

    // Create some sample labels
    const sampleLabels = ['verified', 'featured', 'trending']
    
    for (let i = 0; i < Math.min(5, posts.length); i++) {
      const post = posts[i]
      const label = sampleLabels[Math.floor(Math.random() * sampleLabels.length)]
      
      await this.network.bsky.db.db
        .insertInto('label')
        .values({
          uri: post.ref.uriStr,
          cid: post.ref.cidStr,
          val: label,
          cts: new Date().toISOString(),
          neg: false,
          src: this.network.ozone.ctx.cfg.service.did,
        })
        .execute()
    }
  }

  async close(): Promise<void> {
    await this.network.close()
  }
}

// Default production seed configuration
export const defaultProductionSeedConfig: ProductionSeedConfig = {
  adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@example.com',
  adminPassword: process.env.SEED_ADMIN_PASSWORD || 'admin_password',
  adminHandle: 'admin.example',
  adminDisplayName: 'System Administrator',
  adminDescription: 'Official system administrator account',
  sampleUsers: [
    {
      email: 'alice@example.com',
      handle: 'alice.example',
      password: 'alice_password',
      displayName: 'Alice',
      description: 'Hello, I\'m Alice! 👋',
    },
    {
      email: 'bob@example.com',
      handle: 'bob.example',
      password: 'bob_password',
      displayName: 'Bob',
      description: 'Tech enthusiast and coffee lover ☕',
    },
    {
      email: 'carol@example.com',
      handle: 'carol.example',
      password: 'carol_password',
      displayName: 'Carol',
      description: 'Artist and creative soul 🎨',
    },
    {
      email: 'dan@example.com',
      handle: 'dan.example',
      password: 'dan_password',
      displayName: 'Dan',
      description: 'Developer and open source contributor 💻',
    },
  ],
  samplePosts: [
    {
      author: 'alice.example',
      text: 'Welcome to our new atproto instance! 🎉',
    },
    {
      author: 'bob.example',
      text: 'Excited to be part of this community! The possibilities are endless with atproto.',
    },
    {
      author: 'carol.example',
      text: 'Just finished a beautiful painting. Art has a way of connecting us all. 🎨',
    },
    {
      author: 'dan.example',
      text: 'Working on some cool open source projects today. Love the collaborative nature of the developer community! 💻',
    },
    {
      author: 'admin.example',
      text: 'System is running smoothly! Welcome everyone to our atproto instance.',
    },
  ],
  sampleFollows: [
    { follower: 'alice.example', following: 'bob.example' },
    { follower: 'alice.example', following: 'carol.example' },
    { follower: 'bob.example', following: 'alice.example' },
    { follower: 'bob.example', following: 'dan.example' },
    { follower: 'carol.example', following: 'alice.example' },
    { follower: 'carol.example', following: 'bob.example' },
    { follower: 'dan.example', following: 'alice.example' },
    { follower: 'dan.example', following: 'bob.example' },
    { follower: 'admin.example', following: 'alice.example' },
    { follower: 'admin.example', following: 'bob.example' },
    { follower: 'admin.example', following: 'carol.example' },
    { follower: 'admin.example', following: 'dan.example' },
  ],
}
