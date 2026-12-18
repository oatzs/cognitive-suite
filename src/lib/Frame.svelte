<script>
  import { settings } from "../stores/settingsStore"
  $: frameSrc = `${import.meta.env.BASE_URL}frame-${$settings.theme === 'dark' ? 'dark' : 'light'}.svg`
  $: classes = `absolute w-full h-full ${$$props.class}`
</script>

<img src={frameSrc} class={classes} alt="">
