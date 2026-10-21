import { useCallback, useRef, useState } from 'react'
import type { VkWallPost } from '../../types/studio'
import { openVkWallPost } from '../../vkBridge'
import './HomeVkPosts.css'

type HomeVkPostsProps = {
  posts: VkWallPost[]
  /** Сколько постов показать (по умолчанию все) */
  limit?: number
}

function formatPostDate(timestamp: number): string {
  if (!timestamp) return ''
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(timestamp * 1000))
}

export function HomeVkPosts({ posts, limit }: HomeVkPostsProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const visiblePosts = limit != null ? posts.slice(0, Math.max(0, limit)) : posts
  const single = visiblePosts.length === 1

  const updateActiveIndex = useCallback(() => {
    const track = trackRef.current
    if (!track || visiblePosts.length === 0) return

    const card = track.querySelector<HTMLElement>('.home-vk-posts__card')
    if (!card) return

    const gap = 12
    const cardWidth = card.offsetWidth + gap
    const index = Math.round(track.scrollLeft / cardWidth)
    setActiveIndex(Math.max(0, Math.min(index, visiblePosts.length - 1)))
  }, [visiblePosts.length])

  const scrollToIndex = (index: number) => {
    const track = trackRef.current
    if (!track) return

    const card = track.querySelector<HTMLElement>('.home-vk-posts__card')
    if (!card) return

    const gap = 12
    track.scrollTo({
      left: index * (card.offsetWidth + gap),
      behavior: 'smooth',
    })
    setActiveIndex(index)
  }

  if (visiblePosts.length === 0) {
    return null
  }

  return (
    <section className={`home-vk-posts${single ? ' home-vk-posts--single' : ''}`} aria-label="Новости студии">
      <h3 className="lotos-section-title home-vk-posts__title">
        {single ? 'Из сообщества' : 'Новости студии'}
      </h3>
      <div
        ref={trackRef}
        className="home-vk-posts__track"
        onScroll={updateActiveIndex}
      >
        {visiblePosts.map((post) => (
          <button
            key={post.id}
            type="button"
            className="home-vk-posts__card lotos-card"
            onClick={() => void openVkWallPost(post.ownerId, post.id)}
          >
            {post.imageUrl && (
              <img src={post.imageUrl} alt="" className="home-vk-posts__image" loading="lazy" />
            )}
            <div className="home-vk-posts__body">
              {post.text && <p className="home-vk-posts__text">{post.text}</p>}
              <span className="home-vk-posts__meta">
                {formatPostDate(post.date)}
                <span aria-hidden="true"> · </span>
                Читать в VK
              </span>
            </div>
          </button>
        ))}
      </div>
      {visiblePosts.length > 1 && (
        <div className="home-vk-posts__dots" role="tablist" aria-label="Слайды новостей">
          {visiblePosts.map((post, index) => (
            <button
              key={post.id}
              type="button"
              role="tab"
              className={`home-vk-posts__dot${index === activeIndex ? ' home-vk-posts__dot--active' : ''}`}
              aria-label={`Новость ${index + 1}`}
              aria-selected={index === activeIndex}
              onClick={() => scrollToIndex(index)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
